/** Reading/keyboard/print regressions against an already-running production app.
 * READING_BROWSER=chromium|firefox|webkit; Chromium also creates A4 PDFs.
 * Device emulation and axe do not stand in for a physical device or a screen
 * reader. Inspect the generated PDF pages with inspect-reading-pdf.py as well.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, firefox, webkit } from "playwright-core";
import { renderedContrast } from "./lib/rendered-contrast.mjs";
import { isDeliveredStatic } from "./lib/settled-requests.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3212").replace(/\/$/, "");
const name = process.env.READING_BROWSER ?? "chromium";
const engine = { chromium, firefox, webkit }[name];
assert.ok(engine, `Unknown reading audit browser: ${name}`);
const dir = resolve(process.env.READING_AUDIT_DIR ?? `browser-audit/reading-${name}`);
mkdirSync(dir, { recursive: true });
const article = "/films/the-truman-show";
const legacyArticle = `${article}/article`;
const levels = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"];
const viewports = [
  { label: "phone", width: 390, height: 844 },
  { label: "small-phone", width: 320, height: 480 },
  { label: "landscape", width: 844, height: 390 },
  { label: "desktop", width: 1440, height: 900 },
];
const report = {
  browser: name,
  base,
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  worktreeDirty: Boolean(execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim()),
  results: [], failures: [], console: [], expectedConsole: [], pageErrors: [], expectedPageErrors: [], pageErrorContexts: [], requests: [], httpErrors: [],
  inProgress: null, completed: false,
};
const pdfManifest = { browser: name, files: [], fullSections: [] };

// Actual rendered interface surfaces, not cinematic media and not token text.
// Check the resolved cascade after navigation on the same journey.
async function assertNeutralSurface(locator, label) {
  await locator.waitFor({ state: "visible" });
  const appearance = await locator.evaluate(element => {
    const css = getComputedStyle(element);
    return { background: css.backgroundColor, image: css.backgroundImage };
  });
  const match = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(appearance.background);
  assert.ok(match, `${label}: expected an opaque interface surface, got ${appearance.background}`);
  const channels = match.slice(1).map(Number);
  assert.ok(Math.max(...channels) <= 40 && Math.max(...channels) - Math.min(...channels) <= 2,
    `${label}: black palette drift: ${appearance.background}`);
  assert.equal(appearance.image, "none", `${label}: unexpected interface background image`);
  return appearance;
}

function save() {
  writeFileSync(`${dir}/results.json`, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(`${dir}/pdf-manifest.json`, `${JSON.stringify(pdfManifest, null, 2)}\n`);
}
save();

const browser = await engine.launch({
  ...(name === "chromium" && process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  ...(name === "chromium" ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}),
});
report.version = browser.version();

function observe(page, label, lifecycle, blockedScripts = false, javascriptDisabled = false) {
  const pending = new Set();
  const rscRequests = new Map();
  page.on("request", request => {
    pending.add(request);
    const url = new URL(request.url());
    if (!url.searchParams.has("_rsc")) return;
    const headers = request.headers();
    rscRequests.set(request, { url: request.url(), prefetch: headers["next-router-prefetch"] === "1" || headers.purpose === "prefetch", outcome: "pending" });
  });
  page.on("requestfinished", request => {
    pending.delete(request);
    const entry = rscRequests.get(request);
    if (entry) entry.outcome = "finished";
  });
  page.on("pageerror", error => {
    const message = String(error);
    // Next answers an RSC prefetch carrying an unknown cache key with a 307 to the
    // canonical one; when the reader navigates before that redirect resolves, webkit
    // reports the discarded speculative fetch as "Fetch API cannot load … due to
    // access control checks" — same origin, no data the reader asked for, and the
    // link itself still works through a normal navigation. It is recorded, not
    // hidden, and only this shape is excused: anything else stays a page error.
    if (/due to access control checks/i.test(message) && message.includes("_rsc=") &&
      message.includes(new URL(base).host)) {
      report.expectedPageErrors.push({ label, phase: lifecycle.phase, page: page.url(), message });
      return;
    }
    const rsc = /[?&]_rsc=([^&\s]+)/.exec(message)?.[1];
    const relatedRsc = rsc ? [...rscRequests.values()].filter(entry => new URL(entry.url).searchParams.get("_rsc") === rsc).slice(-10) : [];
    report.pageErrors.push(message);
    report.pageErrorContexts.push({ label, phase: lifecycle.phase, page: page.url(), message, relatedRsc });
  });
  page.on("console", message => {
    if (message.type() !== "error") return;
    if (blockedScripts && /Failed to load resource:.*ERR_(FAILED|ABORTED)/i.test(message.text())) report.expectedConsole.push(message.text());
    else report.console.push(message.text());
  });
  page.on("requestfailed", request => {
    pending.delete(request);
    const entry = rscRequests.get(request);
    if (entry) entry.outcome = `failed: ${request.failure()?.errorText ?? "unknown"}`;
    const url = new URL(request.url());
    const error = request.failure()?.errorText ?? "unknown";
    const headers = request.headers();
    const aborted = /aborted|cancelled|canceled/i.test(error);
    const prefetch = headers["next-router-prefetch"] === "1" || headers.purpose === "prefetch";
    let kind = "unexpected";
    if (blockedScripts && url.pathname.endsWith(".js")) kind = "deliberately-blocked-script";
    else if (javascriptDisabled && url.pathname.endsWith(".js") && error === "csp") kind = "javascript-disabled-by-test";
    else if (url.origin !== new URL(base).origin) kind = "external-egress";
    else if (aborted && url.searchParams.has("_rsc") && prefetch) kind = "cancelled-rsc-prefetch";
    else if (aborted && url.searchParams.has("_rsc")) kind = "cancelled-rsc-navigation";
    else if (aborted) kind = "cancelled-navigation";
    report.requests.push({ kind, url: request.url(), error, prefetch });
  });
  // A response that arrived is not a request still in flight. On a cold runner
  // Playwright can lose the "requestfinished" bookkeeping for a static chunk
  // whose response was already delivered, and the quiet gate used to report
  // that as "requests did not settle" while the page was complete. The URL is
  // still recorded below, so a chunk whose response never arrives still fails.
  const responded = new Set();
  page.on("response", response => {
    responded.add(response.url());
    if (response.status() >= 400 && new URL(response.url()).origin === new URL(base).origin) {
      report.httpErrors.push({ status: response.status(), url: response.url() });
    }
  });
  // Speculative router prefetches are not part of what the reader loaded: when
  // a navigation cancels them they can stay pending for the whole drain window.
  // They are still recorded in the report (and still fail on 4xx/5xx); only the
  // quiet-period gate ignores them.
  const isPrefetch = request => {
    try {
      const headers = request.headers();
      return headers["next-router-prefetch"] === "1" || headers.purpose === "prefetch";
    } catch { return false; }
  };
  // Lazy stills and artwork can stay queued by the browser for the whole life
  // of the page; their arrival is asserted explicitly where they matter (every
  // still decodes, responsive artwork is chosen). A broken image still fails
  // through the 4xx/5xx response gate above.
  // The document icon is fetched by the browser chrome, not by the reader. Next
  // serves it from a hashed route (/icon.svg?icon.<hash>.svg) that Playwright
  // reports as resourceType "other", and on a cold runner the renderer can leave
  // it pending for the whole drain window without ever emitting finished or
  // failed — observed as "reader journey phone: requests did not settle:
  // /icon.svg?icon…" while the same route answers 200 in 37 ms. A missing or
  // broken icon still fails through the 4xx/5xx response gate.
  const isDocumentIcon = request => {
    try {
      return /^\/(?:favicon\.ico|icon\.svg|icon\.png|apple-icon\.png|icon)$/.test(new URL(request.url()).pathname);
    } catch { return false; }
  };
  const stillLoading = () => [...pending].filter(request =>
    !isPrefetch(request) && !isDocumentIcon(request) && request.resourceType() !== "image" &&
    !isDeliveredStatic(request, responded));
  return () => new Promise((resolveQuiet, rejectQuiet) => {
    let quietTimer;
    const deadline = setTimeout(() => finish(new Error(`${label}: requests did not settle: ${stillLoading().map(request => request.url()).join(", ")}`)), 10000);
    function finish(error) {
      clearTimeout(quietTimer);
      clearTimeout(deadline);
      page.off("request", update);
      page.off("requestfinished", update);
      page.off("requestfailed", update);
      if (error) rejectQuiet(error); else resolveQuiet();
    }
    function update() {
      clearTimeout(quietTimer);
      if (!stillLoading().length) quietTimer = setTimeout(() => finish(), 500);
    }
    page.on("request", update);
    page.on("requestfinished", update);
    page.on("requestfailed", update);
    update();
  });
}

async function withPage(options, label, run) {
  const { blockedScripts = false, ...contextOptions } = options;
  const context = await browser.newContext({ colorScheme: "dark", reducedMotion: "reduce", ...contextOptions });
  const page = await context.newPage();
  const lifecycle = { phase: "active" };
  const waitForQuiet = observe(page, label, lifecycle, blockedScripts, contextOptions.javaScriptEnabled === false);
  try {
    const result = await run(page, context);
    // Do not tear down a page while ordinary link prefetches are still in
    // flight: some engines report close-induced rejections as page errors.
    // A quiet-period timeout is itself a failed test; no error is filtered.
    lifecycle.phase = "draining";
    await waitForQuiet();
    return result;
  } catch (error) {
    await page.screenshot({ path: `${dir}/failure-${label}.png` }).catch(() => {});
    throw error;
  } finally {
    lifecycle.phase = "closing";
    await context.close();
  }
}

async function check(label, run) {
  report.inProgress = label;
  save();
  try {
    const detail = await run();
    report.results.push({ label, status: "pass", ...(detail === undefined ? {} : { detail }) });
    console.log(`PASS ${label}`);
  } catch (error) {
    report.failures.push({ label, error: error.stack ?? String(error) });
    console.error(`FAIL ${label}: ${error.message}`);
  }
  report.inProgress = null;
  save();
}

async function openArticle(page, level = "FULL") {
  await page.goto(`${base}${article}?spoilers=${level}`, { waitUntil: "load" });
  await page.locator(".readingOutlineTrigger").waitFor({ state: "visible" });
}

// Range geometry intersects the trigger and the actual topmost hit target. A
// line behind an *opaque* sticky header is not a visible reading-line overlap.
// Wheel input is real; this check never sets scrollTop or calls scrollTo.
async function wheelReading(page, viewport) {
  await page.mouse.move(8, Math.max(80, Math.floor(viewport.height / 2)));
  const totalHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const delta = Math.max(220, Math.ceil(totalHeight / 60));
  const samples = { wheels: 0, maximumScroll: 0, behindOpaqueHeader: 0, visibleOverlaps: [], firstBehind: null };
  for (let index = 0; index < 65; index += 1) {
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(45);
    const sample = await page.evaluate(() => {
      const button = document.querySelector(".readingOutlineTrigger");
      const header = document.querySelector(".siteHeader");
      const buttonRect = button.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();
      const background = getComputedStyle(header).backgroundColor;
      const opaque = /^rgb\(/.test(background) || (/^rgba\(/.test(background) && /,\s*1\s*\)$/.test(background));
      let behind = 0;
      const visible = [];
      let example = null;
      for (const element of document.querySelectorAll(".articleParagraph, .articleStandfirst, .sectionIntro")) {
        const parentRect = element.getBoundingClientRect();
        if (parentRect.bottom <= buttonRect.top || parentRect.top >= buttonRect.bottom) continue;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (!node.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects()) {
            const left = Math.max(rect.left, buttonRect.left);
            const right = Math.min(rect.right, buttonRect.right);
            const top = Math.max(rect.top, buttonRect.top);
            const bottom = Math.min(rect.bottom, buttonRect.bottom);
            if (right - left < 1 || bottom - top < 1) continue;
            const x = (left + right) / 2;
            const y = (top + bottom) / 2;
            if (!button.contains(document.elementFromPoint(x, y))) continue;
            const underHeader = opaque && x >= headerRect.left && x <= headerRect.right && bottom <= headerRect.bottom + 0.5;
            const collision = { text: node.textContent.trim().slice(0, 100), x, y, top, bottom, headerBottom: headerRect.bottom, background };
            if (underHeader) { behind += 1; example ??= collision; } else visible.push(collision);
          }
        }
      }
      return { y: scrollY, behind, visible, example, atEnd: scrollY + innerHeight >= document.documentElement.scrollHeight - 2 };
    });
    samples.wheels += 1;
    samples.maximumScroll = Math.max(samples.maximumScroll, sample.y);
    samples.behindOpaqueHeader += sample.behind;
    samples.firstBehind ??= sample.example;
    samples.visibleOverlaps.push(...sample.visible);
    if (sample.atEnd) break;
  }
  assert.ok(samples.maximumScroll > viewport.height, "real wheel did not scroll the article");
  assert.deepEqual(samples.visibleOverlaps, [], "the outline trigger intercepted visible article text");
  return samples;
}

// Passive diagnostics for cross-engine anchor failures: never dispatch input or
// change focus/scroll here. The trace survives in the failed audit report.
async function observeOutlineEvents(page) {
  await page.evaluate(() => {
    if (window.__readingOutlineTrace) return;
    const trace = window.__readingOutlineTrace = [];
    const record = event => {
      const target = event.target instanceof Element ? event.target : null;
      trace.push({ type: event.type, target: target?.tagName, targetId: target?.id,
        href: target?.closest("a")?.getAttribute("href"), hash: location.hash,
        active: document.activeElement?.tagName, activeId: document.activeElement?.id,
        prevented: event.defaultPrevented, y: scrollY });
      if (trace.length > 30) trace.shift();
    };
    document.addEventListener("focusin", record, true);
    document.addEventListener("click", record, true);
    window.addEventListener("hashchange", record);
  });
}

async function waitForOutlineArrival(page, hash, { requireVisible = false, timeout = 30000 } = {}) {
  try {
    await page.waitForFunction(({ expected, visible }) => {
      const section = document.getElementById(expected.slice(1));
      const heading = document.getElementById(section?.getAttribute("aria-labelledby") ?? "");
      if (location.hash !== expected || !section || document.activeElement !== heading) return false;
      const rect = heading?.getBoundingClientRect();
      return !visible || (rect && rect.top >= document.querySelector(".siteHeader").getBoundingClientRect().bottom - 1 && rect.top < innerHeight);
    }, { expected: hash, visible: requireVisible }, { timeout });
  } catch (error) {
    const state = await page.evaluate(expected => {
      const section = document.getElementById(expected.slice(1));
      const heading = document.getElementById(section?.getAttribute("aria-labelledby") ?? "");
      const active = document.activeElement;
      return { expected, hash: location.hash, y: scrollY, active: active?.outerHTML.slice(0, 250),
        headingId: heading?.id, headingTop: heading?.getBoundingClientRect().top,
        headerBottom: document.querySelector(".siteHeader")?.getBoundingClientRect().bottom,
        panelHidden: document.querySelector(".readingOutlinePanel")?.hidden,
        events: window.__readingOutlineTrace?.slice(-12) };
    }, hash);
    throw new Error(`Outline arrival failed: ${JSON.stringify(state)}; ${error.message}`);
  }
}

// Firefox may include a scrollable navigation region itself in sequential
// focus order before its links. Accept that one meaningful stop, but still
// verify every link in order; never skip an unknown focus target.
async function tabThroughOutline(page, hashes, lastIndex) {
  const readActive = () => page.evaluate(() => ({
    hash: document.activeElement?.hash,
    panel: document.activeElement?.matches(".readingOutlinePanel"),
    tag: document.activeElement?.tagName,
    className: document.activeElement?.className,
    expanded: document.querySelector(".readingOutlineTrigger")?.getAttribute("aria-expanded"),
  }));
  let panelStop = false;
  for (let index = 0; index <= lastIndex; index += 1) {
    await page.keyboard.press("Tab");
    let active = await readActive();
    if (index === 0 && active.panel) {
      panelStop = true;
      await page.keyboard.press("Tab");
      active = await readActive();
    }
    assert.equal(active.hash, hashes[index], `Tab order skipped an outline link: ${JSON.stringify(active)}`);
  }
  return panelStop;
}

async function testOutline(page, viewport) {
  await openArticle(page);
  const trigger = page.locator(".readingOutlineTrigger");
  const bounds = await page.evaluate(() => {
    const header = document.querySelector(".siteHeader").getBoundingClientRect();
    const button = document.querySelector(".readingOutlineTrigger").getBoundingClientRect();
    const menu = document.querySelector(".menuButton").getBoundingClientRect();
    return { header: header.toJSON(), button: button.toJSON(), menu: menu.toJSON(), scrollWidth: document.documentElement.scrollWidth, width: innerWidth };
  });
  assert.ok(bounds.button.left >= bounds.header.left - 1 && bounds.button.right <= bounds.header.right + 1);
  assert.ok(bounds.button.top >= bounds.header.top && bounds.button.bottom <= bounds.header.bottom + 1);
  assert.ok(bounds.scrollWidth <= bounds.width + 1, `horizontal overflow: ${JSON.stringify(bounds)}`);
  if (bounds.menu.width > 0) assert.ok(bounds.button.right <= bounds.menu.left + 1, "outline and menu overlap");
  const wheel = await wheelReading(page, viewport);
  await page.screenshot({ path: `${dir}/wheel-${viewport.label}.png` });

  // Return with ordinary navigation, not an artificial scrollTop adjustment.
  await openArticle(page);
  await observeOutlineEvents(page);
  await trigger.click();
  const panel = page.locator(".readingOutlinePanel");
  await panel.waitFor({ state: "visible" });
  const box = await panel.boundingBox();
  assert.ok(box.x >= -1 && box.x + box.width <= viewport.width + 1, `panel outside viewport: ${JSON.stringify(box)}`);
  assert.ok(box.y >= 0 && box.y + box.height <= viewport.height + 1, `panel outside viewport: ${JSON.stringify(box)}`);
  await page.screenshot({ path: `${dir}/outline-${viewport.label}.png` });
  const beforeScroll = await panel.evaluate(element => ({ panel: element.scrollTop, page: scrollY }));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, Math.max(350, viewport.height));
  await page.waitForTimeout(100);
  const afterScroll = await panel.evaluate(element => ({ panel: element.scrollTop, page: scrollY, max: element.scrollHeight - element.clientHeight }));
  assert.ok(afterScroll.max > 0 && afterScroll.panel > beforeScroll.panel, `panel did not scroll: ${JSON.stringify(afterScroll)}`);
  assert.ok(Math.abs(afterScroll.page - beforeScroll.page) < 2, "panel wheel scrolled the article instead");
  await page.keyboard.press("Escape");
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  assert.ok(await trigger.evaluate(element => document.activeElement === element), "Escape did not return focus to outline trigger");

  const hashes = await panel.locator('a[href^="#"]').evaluateAll(links => links.map(link => link.hash));
  const sectionIds = await page.locator(".articleSection").evaluateAll(sections => sections.map(section => `#${section.id}`));
  assert.deepEqual(hashes, sectionIds, "outline must expose exactly the projected sections");
  const reached = [];
  let panelStops = 0;
  for (let index = 0; index < hashes.length; index += 1) {
    await trigger.focus();
    await page.keyboard.press("Enter");
    await panel.waitFor({ state: "visible" });
    if (await tabThroughOutline(page, hashes, index)) panelStops += 1;
    await page.keyboard.press("Enter");
    await waitForOutlineArrival(page, hashes[index]);
    const landing = await page.evaluate(() => ({
      hash: location.hash, active: document.activeElement.id,
      headingTop: document.activeElement.getBoundingClientRect().top,
      headerBottom: document.querySelector(".siteHeader").getBoundingClientRect().bottom,
      height: innerHeight,
    }));
    assert.ok(landing.headingTop >= landing.headerBottom - 1 && landing.headingTop < landing.height, `heading hidden: ${JSON.stringify(landing)}`);
    reached.push(landing);
  }
  if (panelStops && process.env.GITHUB_ACTIONS === "true") {
    console.log(`::notice title=Outline focus::${name}/${viewport.label}: the scrollable panel was a Tab stop before its links on ${panelStops}/${hashes.length} openings; every link was then checked in order.`);
  }
  return { bounds, wheel, panel: { box, beforeScroll, afterScroll, panelStops }, reached };
}

async function tabTo(page, selector, limit = 16) {
  for (let attempt = 0; attempt < limit; attempt += 1) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(target => document.activeElement?.matches(target), selector)) return;
  }
  throw new Error(`Tab did not reach ${selector}`);
}
const watchSelector = '.observatoryHero a.movieWatchLink';
const journalSelector = 'a.observatoryCta[href="#films"]';

async function checkEntranceFocus(page, selector) {
  await tabTo(page, selector);
  // Even the reduced-motion rule has a nonzero duration. On the keydown
  // frame Chromium still reports the previous 0px outline.
  await page.waitForFunction(target => {
    const el = document.activeElement;
    if (!el.matches(target + ":focus-visible")) return false;
    const r = el.getBoundingClientRect();
    const css = getComputedStyle(el);
    return css.outlineStyle !== "none" &&
      parseFloat(css.outlineWidth) >= 2 && css.outlineColor !== "transparent" &&
      css.outlineColor !== "rgba(0, 0, 0, 0)" &&
      el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  }, selector, { timeout: 2500 });
}

async function enterStudio(page) {
  await checkEntranceFocus(page, '.openingRail a[href="#studio"]');
  await page.keyboard.press("Enter");
  await page.waitForURL(url => url.hash === "#studio");
  await page.waitForFunction(() => document.getElementById("studio").getBoundingClientRect().top < 115);
}

async function checkHomeActions(page, label) {
  const watch = page.locator(watchSelector);
  const journal = page.locator(journalSelector);
  assert.equal(await watch.count(), 1);
  assert.equal(await watch.getAttribute("href"), article + "/watch");
  assert.match(await watch.getAttribute("aria-label"), /по сценам.*Шоу Трумана/i);
  assert.equal(await journal.count(), 1);
  assert.match(await journal.innerText(), /Выбрать фильм/i);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const reachable = await watch.evaluate(el => {
    const r = el.getBoundingClientRect();
    const header = document.querySelector(".siteHeader").getBoundingClientRect();
    return r.height >= 44 && r.top >= header.bottom - 1 &&
      r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth &&
      el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  assert.ok(reachable, "the direct scene link is fully visible and usable on arrival in the studio");
  // The secondary link can sit directly on the photographic backdrop. Test
  // the painted pixels under both labels, including any nested text spans.
  const contrast = await renderedContrast(page,
    [watchSelector, journalSelector].map(selector => ({ target: [selector] })),
    dir + "/entrance-contrast", label, { restrictToTargetBounds: true });
  assert.ok(contrast.pass, "home action contrast: " + JSON.stringify({
    missing: contrast.missing, failed: contrast.ranges.filter(r => !r.pass),
  }));
}

async function menuNavigation(page, source, input) {
  await page.goto(`${base}${source}`, { waitUntil: "load" });
  await page.locator(".menuButton").waitFor({ state: "visible" });
  if (input === "keyboard") {
    await tabTo(page, ".menuButton");
    await page.keyboard.press("Enter");
    await tabTo(page, '#site-menu a[href="/#films"]');
    await page.keyboard.press("Enter");
  } else {
    await page.locator(".menuButton").click();
    await page.locator('#site-menu a[href="/#films"]').click();
  }
  await page.waitForFunction(() => location.pathname === "/" && location.hash === "#films" && document.activeElement?.id === "films");
  const landing = await page.evaluate(() => ({
    hash: location.hash, active: document.activeElement.id, y: scrollY,
    top: document.querySelector("#films").getBoundingClientRect().top,
    headerBottom: document.querySelector(".siteHeader").getBoundingClientRect().bottom,
    height: innerHeight, expanded: document.querySelector(".menuButton").getAttribute("aria-expanded"),
  }));
  assert.equal(landing.expanded, "false");
  assert.ok(landing.top >= landing.headerBottom - 1 && landing.top < landing.height, `anchor is obscured: ${JSON.stringify(landing)}`);
  await page.keyboard.press("Tab");
  const next = await page.evaluate(() => ({ id: document.activeElement.id, inside: Boolean(document.activeElement.closest("#films")), y: scrollY }));
  assert.ok(next.inside, `next Tab left the selected section: ${JSON.stringify(next)}`);
  assert.ok(next.y > landing.y - 200, "next Tab jumped to the hero");
  await page.goBack({ waitUntil: "load" });
  await page.waitForURL(`${base}${source}`);
  await page.goForward({ waitUntil: "load" });
  await page.waitForURL(`${base}/#films`);
  return { landing, next, back: source, forward: new URL(page.url()).hash };
}

async function manifest(page) {
  return page.evaluate(() => ({
    sections: [...document.querySelectorAll(".articleSection")].map(section => ({
      id: section.id, title: document.getElementById(section.getAttribute("aria-labelledby"))?.textContent.trim(),
    })),
    supportItems: [...document.querySelectorAll(".articleParagraph a.textRef")].map(item => item.textContent.trim()),
    decisionItems: [...document.querySelectorAll("details.articleVerdictContext :is(.filmDecisionOptions > *, .filmKnowledgeGrid > *, .filmDecisionContext > *)")].map(item => item.textContent.trim()),
    qualifications: [...document.querySelectorAll(".articleVerdictContext:last-of-type li")].map(item => item.textContent.trim()),
    tableCells: [...document.querySelectorAll("table.articleTable :is(th,td)")].map(cell => cell.textContent.trim()).filter(Boolean),
    verdict: document.querySelector(".articleVerdictGrid")?.textContent.trim() ?? null,
    skipLink: document.querySelector(".skipLink")?.textContent.trim() ?? null,
  }));
}
async function pdf(page, file, metadata, background) {
  const before = await page.locator(".articleShell details").evaluateAll(details => details.map(item => item.open));
  await page.pdf({ path: `${dir}/${file}`, format: "A4", preferCSSPageSize: true, printBackground: background });
  const after = await page.locator(".articleShell details").evaluateAll(details => details.map(item => item.open));
  assert.deepEqual(after, before, `${file}: printing changed the screen disclosure state`);
  pdfManifest.files.push({ file, background, disclosureStates: before, ...metadata, ...(await manifest(page)) });
  save();
}

try {

  for (const viewport of viewports.filter(item => item.label === "phone" || item.label === "desktop")) {
    await check(`DIVE Sirius ${viewport.label}: inspect, branch, classify, reconsider, return`, () =>
      withPage({ viewport: { width: viewport.width, height: viewport.height } }, `dive-${viewport.label}`, async page => {
        await page.goto(base + article, { waitUntil: "load" });
        const entry = page.locator(".diveEntryAction");
        await entry.click();
        const dialog = page.locator(".diveDialog");
        await dialog.getByRole("button", { name: "Рассмотреть маркировку" }).click();
        await dialog.getByRole("button", { name: "Сформулировать гипотезу" }).click();
        await dialog.getByRole("button", { name: "Обычная случайность" }).click();
        await dialog.getByRole("button", { name: "Выбрать способ проверки" }).click();
        await dialog.getByRole("button", { name: "Сообщение", exact: true }).click();
        await dialog.getByRole("button", { name: "Как сообщение", exact: true }).click();
        await dialog.getByRole("button", { name: "Такое объяснение присутствует в тексте." }).click();
        await dialog.getByRole("button", { name: "Независимая проверка", exact: true }).click();
        await dialog.getByRole("button", { name: "Разные первоисточники", exact: true }).click();
        assert.equal(await dialog.locator(".diveExperiment svg").getAttribute("aria-label"), "Три сообщения из трёх условно независимых источников");
        await dialog.getByRole("button", { name: "Независимо проверяемая запись происхождения предмета." }).click();
        await dialog.getByRole("button", { name: "Сообщение", exact: true }).click();
        assert.equal(await dialog.getByRole("button", { name: "Такое объяснение присутствует в тексте." }).getAttribute("aria-pressed"), "true");
        assert.equal(await dialog.getByRole("button", { name: "Как сообщение", exact: true }).getAttribute("aria-pressed"), "true");
        await page.screenshot({ path: `${dir}/dive-${viewport.label}-branch.png` });
        await dialog.getByRole("button", { name: "Соединить сведения" }).click();
        for (const [i, label] of ["Наблюдение", "Сообщение", "Гипотеза"].entries()) {
          await dialog.locator(".diveSort").nth(i).getByRole("button", {name: label, exact: true}).click();
        }
        await dialog.getByRole("button", {name:"Вернуться к первому выводу"}).click();
        await dialog.getByRole("button", {name:"Недостаточно сведений",exact:true}).click();
        await dialog.getByRole("button", {name:"Открыть итог"}).click();
        await dialog.getByRole("heading",{name:"Вы открыли различие"}).waitFor();
        await page.screenshot({path:`${dir}/dive-${viewport.label}-synthesis.png`});
        await dialog.getByRole("button",{name:"Продолжить статью"}).click();
        assert.equal(await dialog.evaluate(el => el.open), false);
        assert.equal(await entry.evaluate(el => document.activeElement === el), true);
        await entry.click();
        await dialog.getByRole("heading",{name:"Вы открыли различие"}).waitFor();
        await page.keyboard.press("Escape");
        assert.equal(await dialog.evaluate(el => el.open), false);
        return {viewport:viewport.label, resumed:true};
      }));
  }
  // #152: follow the reader journey on both viewport classes, not an isolated
  // component fixture. Screenshots are taken only after the actual actions.
  for (const viewport of viewports.filter(item => item.label === "phone" || item.label === "desktop")) {
    await check(`chapter, scene and character keep the reading position on ${viewport.label}`, () =>
      withPage({ viewport: { width: viewport.width, height: viewport.height } }, "scene-visit-" + viewport.label, async page => {
        const original = base + article + "?spoilers=FULL#truman-article-decision";
        await page.goto(original, {waitUntil:"load"});
        const ship = page.locator('.sceneInvitation[data-prop="vessel"][aria-haspopup=dialog]');
        const place = async link => {
          await link.focus();
          await link.evaluate(el => el.scrollIntoView({ block:"center", behavior:"instant" }));
          // Measure at activation. A browser may finish a previous keyboard
          // scroll between focus and the real click dispatched by Enter.
          await link.evaluate(el => el.addEventListener("click", () => {
            window.__cinemaTop = el.getBoundingClientRect().top;
          }, { once:true }));
          await page.keyboard.press("Enter");
          return page.evaluate(() => window.__cinemaTop);
        };
        const returned = async (link, start) => {
          await page.locator("dialog[open]").first().waitFor({ state:"detached" });
          await page.waitForFunction(() => document.activeElement?.hasAttribute("data-cinema"));
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          const result = await link.evaluate(el => ({
            top:el.getBoundingClientRect().top, focused:document.activeElement === el,
          }));
          assert.ok(result.focused && Math.abs(result.top - start) < 2, JSON.stringify({ start, result }));
          assert.equal(page.url(), original);
        };
        await ship.waitFor();
        await page.keyboard.press("Tab");
        const top = await place(ship);
        const stage = page.locator(".cinemaVisit[open]");
        await stage.locator('.hall[data-part="6"][data-ready=true]').waitFor();
        await stage.locator(".look").last().click();
        await stage.locator(".art.vessel[data-look='2']").waitFor();
        await stage.getByRole("button",{name:"Читать глубже"}).click();
        await stage.locator("dialog.reading[open]").waitFor();
        assert.equal(await page.evaluate(() => {
          const ids = [...document.querySelectorAll("[id]")].map(el=>el.id);
          return ids.length - new Set(ids).size;
        }),0,"embedded reading must not duplicate chapter IDs");
        await page.keyboard.press("Escape");
        await stage.locator("dialog.reading").waitFor({state:"detached"});
        await stage.getByRole("button",{name:"К тексту",exact:true}).click();
        await returned(ship, top);

        const portraits = page.locator(".castChoices a[data-cinema]");
        assert.equal(await portraits.count(),6);
        const friend = portraits.filter({hasText:"Марлон"});
        const origin = await place(friend);
        const second = page.locator(".portraitPage .turnChoices button").last();
        await second.click();
        await page.locator(".portraitMoves button").filter({hasText:"К сцене"}).click();
        await stage.locator('.hall[data-part="7"] .art[data-look="1"]').waitFor();
        await page.goBack();
        await stage.waitFor({state:"detached"});
        assert.equal(await second.getAttribute("aria-pressed"),"true");
        await page.keyboard.press("Escape");
        await returned(friend,origin);
        return { viewpoint: "7-3", portrait: "Марлон", linkedScene: "8-2" };
      }));
    await check(`full article and SIRIUS round trip on ${viewport.label}`, () =>
      withPage({ viewport: { width: viewport.width, height: viewport.height } }, `reader-dive-${viewport.label}`, async page => {
        await page.goto(`${base}${article}?spoilers=full`);
        await page.getByRole("link", { name: "Осмотреть прожектор" }).click();
        await page.waitForURL(url => url.pathname === article + "/dive" && url.searchParams.get("spoilers") === "full" && url.searchParams.get("act") === "sirius");
        // #152: the default dive is the investigation engine. The SIRIUS act
        // announces itself and the return link carries the level back.
        // The act rail collapses below its own disclosure, so the current act is
        // asserted as attached; what the reader sees is the investigation body.
        const currentAct = page.locator('[aria-current="step"]', { hasText: "01 / SIRIUS" });
        await currentAct.waitFor({ state: "attached" });
        assert.equal(await currentAct.textContent(), "01 / SIRIUS");
        await page.locator("#investigation-title").waitFor({ state: "visible" });
        await page.getByRole("link", { name: /Вернуться к чтению/ }).click();
        await page.waitForURL(url => url.pathname === article && url.searchParams.get("spoilers") === "full");
        await page.locator("#article-verdict").waitFor({ state: "attached" });
        // The standalone room experience is still shipped behind ?legacy=1.
        await page.goto(`${base}${article}/dive?legacy=1&act=sirius&spoilers=full`);
        await page.locator('.diveStandalone[data-room="sirius"]').waitFor();
      }));

    await check("home to first scene and back by keyboard " + viewport.label, () =>
      withPage({ viewport: { width: viewport.width, height: viewport.height } }, "watch-" + viewport.label, async page => {
        await page.goto(base, { waitUntil: "load" });
        await page.locator(".boothAction[aria-pressed]").waitFor();
        assert.ok(await page.locator(".prologue").evaluate(el => el.getBoundingClientRect().top < innerHeight));
        await enterStudio(page);
        await checkHomeActions(page, viewport.label);
        await checkEntranceFocus(page, watchSelector);
        await page.keyboard.press("Enter");
        await page.waitForURL(base + article + "/watch");
        await page.locator('.hall[data-ready="true"][data-part="0"]').waitFor();
        assert.equal(await page.locator("main h1").textContent(), "Звезда на тротуаре");
        assert.equal(await page.locator("dialog[open]").count(), 0, "safe entry requires no consent");
        await page.goBack({ waitUntil: "load" });
        await page.waitForURL(base + "/#studio");
        await page.locator(watchSelector).waitFor();
        assert.equal(await page.locator(".hall").count(), 0);
      }));

    await check(`reader journey ${viewport.label}: entry, opening, evidence, full text and legacy links`, () =>
      withPage({ viewport: { width: viewport.width, height: viewport.height } }, `reader-${viewport.label}`, async page => {
        await page.goto(base, { waitUntil: "load" });
        const title = page.locator(".prologue h1#hero-title");
        assert.equal((await title.innerText()).replace(/\s+/g," ").trim(), "За пределами кадра");
        for (const selector of [".observatoryPromise", ".observatoryIntro"]) {
          const copy = page.locator(selector);
          assert.ok(await copy.isVisible() && (await copy.innerText()).trim(), selector + " is readable");
        }
        assert.equal(await page.locator(".observatoryHero").getAttribute("data-art"),"studio");
        assert.equal(await page.locator(".observatoryHero video,.observatoryPicture").count(),0);
        const camera = page.locator("img.boothPrint");
        await camera.evaluate(img => img.decode());
        assert.equal(await camera.getAttribute("src"), "/movie/booth/camera.webp");
        assert.ok(await camera.isVisible());
        assert.equal(await page.locator(".observatoryVideo").count(),0,"no legacy background video");
        assert.equal(await page.locator(".boothCanvas[data-ready=true]").count(), 0, "still on reduced motion");
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true,"hero fits viewport");
        await assertNeutralSurface(page.locator(".siteHeader"), "observatory header");
        await page.screenshot({path:`${dir}/observatory-${viewport.label}.png`});
        assert.equal(await page.locator(".siteHeader a[href$='/dive']").count(), 0, "global navigation must not pick a film");
        assert.equal(await page.locator(".lensStageSection, .characterGrid, .articleSection").count(),0,"journal does not embed a selected film's analysis");
        await enterStudio(page);
        await checkEntranceFocus(page, journalSelector);
        await page.keyboard.press("Enter");
        await page.waitForURL(url => url.pathname === "/" && url.hash === "#films");
        await page.waitForFunction(() => document.activeElement?.id === "films");
        const sectionFocus = await page.locator("#films").evaluate(el=>({ outline:getComputedStyle(el).outlineStyle, marker:getComputedStyle(el.querySelector("h2"),"::before").borderInlineStartWidth, keyboard:el.matches(":focus-visible") }));
        assert.equal(sectionFocus.outline,"none","fragment focus must not frame the whole journal");
        if(sectionFocus.keyboard) assert.ok(parseFloat(sectionFocus.marker)>=3,"visible focus marker at journal heading");
        const selectedFilm = page.locator(`#films a.filmRow[href="${article}/watch"]`);
        await selectedFilm.scrollIntoViewIfNeeded();
        await selectedFilm.locator("img").evaluate(img=>img.decode());
        await assertNeutralSurface(selectedFilm, "journal film card");
        await page.screenshot({path:`${dir}/journal-${viewport.label}-selection.png`});
        await selectedFilm.click();
        await page.waitForURL(url => url.pathname === article + "/watch" && !url.search);
        await page.locator(".hall[data-ready=true]").waitFor();
        assert.match(await page.locator(".hall h1").innerText(),/Звезда\s+на тротуаре/i);
        await page.screenshot({path:`${dir}/journal-${viewport.label}-first-reading.png`});
        await page.goBack({waitUntil:"load"});
        await page.waitForURL(url => url.pathname === "/" && url.hash === "#films");
        assert.ok(await selectedFilm.evaluate(el=>{const box=el.getBoundingClientRect();return box.bottom>0&&box.top<innerHeight;}),"Back returns to the selected card");
        const story = page.locator(`#articles a.shelfStory[href="${article}"]`);
        assert.equal(await story.locator("video").count(), 0);
        await story.click();
        await page.waitForURL(url => url.pathname === article && !url.search);
        await page.locator(".articleSection").first().waitFor({state:"visible"});
        assert.equal(await page.locator(".articleSection").count(),1,"first reading stays spoiler-free");
        await page.locator(`.articleHeaderLinks a[href^="${article}/dive"]`).click();
        await page.waitForURL(url => url.pathname === article + "/dive");
        await page.locator('[aria-current="step"]', { hasText: "01 / SIRIUS" }).waitFor({ state: "attached" });
        await page.locator("#investigation-title").waitFor({ state: "visible" });
        assert.equal(await page.locator("h1").count(), 1);
        assert.equal(await page.locator("#article-verdict").count(), 0);
        // The engine paints nothing itself: the act sits on the page surface, so
        // every painted surface inside <main> must stay neutral and imageless.
        // A colour read while a transition is still interpolating is not the palette
        // the reader ends up with: firefox once reported rgb(34, 33, 40) on a run
        // whose successor, with the same invariant and the same product, was clean.
        // Sample until two reads a beat apart agree, then judge that settled set.
        const painted = await page.evaluate(async () => {
          const snapshot = () => {
            const main = document.querySelector("main");
            if (!main) return [];
            const seen = [];
            for (const element of [main, ...main.querySelectorAll("*")]) {
              const css = getComputedStyle(element);
              if (css.backgroundColor === "rgba(0, 0, 0, 0)") continue;
              if (css.backgroundColor === "transparent") continue;
              const kind = element.tagName.toLowerCase()
                + (element.id ? "#" + element.id : "")
                + (typeof element.className === "string" && element.className.trim()
                  ? "." + element.className.trim().split(/\s+/)[0] : "")
                + (element.getAttribute("type") ? "[type=" + element.getAttribute("type") + "]" : "");
              const same = seen.find(item => item.background === css.backgroundColor && item.image === css.image);
              if (same) { same.owners.add(kind); continue; }
              seen.push({ background: css.backgroundColor, image: css.backgroundImage, owners: new Set([kind]) });
            }
            return seen;
          };
          const signature = list => list.map(item => item.background + "|" + item.image).sort().join(";");
          let settled = snapshot();
          let stable = false;
          for (let attempt = 0; attempt < 20; attempt += 1) {
            await new Promise(resolve => setTimeout(resolve, 150));
            const current = snapshot();
            if (signature(current) === signature(settled)) { settled = current; stable = true; break; }
            settled = current;
          }
          return {
            painted: settled.map(item => ({ background: item.background, image: item.image, owners: [...item.owners] })),
            stable,
          };
        });
        // If three seconds of sampling never agreed, the report must say so: a verdict
        // read off a moving surface is a weaker claim, and the next reader of this
        // failure should not have to guess which one it was.
        const colourNote = painted.stable ? "" : " (the surface set was still changing after 3 s)";
        assert.ok(painted.painted.length > 0, "SIRIUS act: expected the investigation to paint a surface");
        for (const surface of painted.painted) {
          const match = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(surface.background);
          assert.ok(match, `SIRIUS act: expected an opaque interface surface, got ${surface.background} on ${surface.owners.join(", ")}${colourNote}`);
          const channels = match.slice(1).map(Number);
          assert.ok(Math.max(...channels) <= 40 && Math.max(...channels) - Math.min(...channels) <= 2,
            `SIRIUS act: black palette drift: ${surface.background} on ${surface.owners.join(", ")}${colourNote}`);
          assert.equal(surface.image, "none", "SIRIUS act: unexpected interface background image");
        }
        await page.screenshot({path:`${dir}/dive-${viewport.label}-standalone.png`});
        // The three-room SIRIUS → FEAR → MEMORY walk below is the standalone
        // experience, shipped behind ?legacy=1 since #152; enter it explicitly
        // and at the level the reader actually carries from the journal.
        // The walk needs two rooms in one session, and at NONE the standalone
        // experience has no FEAR room — so it starts with early spoilers, which
        // is exactly what «Продолжить в FEAR» announces to the reader.
        await page.goto(`${base}${article}/dive?legacy=1&act=sirius&spoilers=minor`);
        await page.locator(".diveStandalone .diveJourney").waitFor({ state: "visible" });
        // The next room stays mounted but hidden until SIRIUS is finished: the
        // invariant is what the reader can see, not what exists in the DOM.
        assert.equal(await page.locator(".fearJourney").isVisible(),false,"fear is not shown before consent");
        const sirius = page.locator(".diveStandalone .diveJourney");
        await sirius.getByRole("button",{name:"Рассмотреть маркировку"}).click();
        await sirius.getByRole("button",{name:"Сформулировать гипотезу"}).click();
        await sirius.getByRole("button",{name:"Недостаточно сведений",exact:true}).click();
        await sirius.getByRole("button",{name:"Выбрать способ проверки"}).click();
        await sirius.getByRole("button",{name:"Предмет",exact:true}).click();
        await sirius.getByRole("button",{name:"На приборе видна надпись.",exact:true}).click();
        await sirius.getByRole("button",{name:"Соединить сведения"}).click();
        for (const [i,label] of ["Наблюдение","Сообщение","Гипотеза"].entries()) {
          await sirius.locator(".diveSort").nth(i).getByRole("button",{name:label,exact:true}).click();
        }
        await sirius.getByRole("button",{name:"Вернуться к первому выводу"}).click();
        await sirius.getByRole("button",{name:"Недостаточно сведений",exact:true}).click();
        await sirius.getByRole("button",{name:"Открыть итог"}).click();
        await sirius.getByRole("button",{name:"Продолжить в FEAR"}).click();
        const fear = page.locator(".fearJourney");
        await fear.waitFor({ state: "visible" });
        await fear.getByRole("button",{name:"Отложить переправу",exact:true}).click();
        await fear.getByRole("button",{name:"Открыть прошлое героя"}).click();
        await fear.getByRole("button",{name:"Изменить условия"}).click();
        await fear.getByRole("button",{name:"Приемлемые по проверке",exact:true}).click();
        await fear.getByRole("button",{name:"Есть независимая проверка",exact:true}).click();
        await fear.getByRole("button",{name:"Проверить условия и попросить помощи",exact:true}).click();
        await assertNeutralSurface(page.locator(".diveStandalone"), "FEAR room");
        await page.screenshot({path:`${dir}/dive-${viewport.label}-fear.png`});
        await fear.getByRole("button",{name:"Сопоставить решения"}).click();
        await fear.getByRole("button",{name:"Завершить второе погружение"}).click();
        assert.equal(await page.locator(".diveRoomRail").getByText("Исследовано",{exact:true}).count(),2);
        await fear.getByRole("button",{name:"Вернуться в SIRIUS"}).click();
        assert.equal(await sirius.getByRole("heading",{name:"Вы открыли различие"}).isVisible(),true);
        await page.locator(".diveRoomRail").getByRole("button",{name:/FEAR/}).click();
        assert.equal(await fear.getByRole("heading",{name:"Страх и свобода"}).isVisible(),true);
        assert.equal(await fear.getByText("Вы изменили решение.",{exact:false}).isVisible(),true);
        await page.locator(".diveRoomContinue").click();
        const memory = page.locator(".memoryJourney");
        await memory.getByRole("button",{name:"Семейный альбом",exact:true}).click();
        await memory.getByRole("button",{name:"Фрагменты журналов",exact:true}).click();
        const albumToggle=memory.locator(".memoryFragmentToggle").filter({hasText:"Семейный альбом"});
        assert.equal(await albumToggle.getAttribute("aria-expanded"),"true");
        await albumToggle.click();
        assert.equal(await albumToggle.getAttribute("aria-expanded"),"false");
        assert.equal(await albumToggle.getByText("Изучено",{exact:true}).count(),1,"closing does not erase the read mark");
        assert.equal(await memory.locator(".diveInstrumentReadout").getByText("2 / 2 изучено",{exact:true}).count(),1);
        assert.equal(await memory.getByRole("button",{name:"Собрать два фрагмента"}).isEnabled(),true,"read history survives disclosure closing");
        await memory.getByRole("button",{name:"Собрать два фрагмента"}).click();
        await memory.getByRole("button",{name:"Фрагменты журналов",exact:true}).click();
        await memory.getByRole("button",{name:"Семейная преемственность",exact:true}).click();
        await memory.getByRole("button",{name:"Право на собственную историю",exact:true}).click();
        await assertNeutralSurface(page.locator(".diveStandalone"), "MEMORY room");
        await page.screenshot({path:`${dir}/dive-${viewport.label}-memory.png`});
        await memory.getByRole("button",{name:"Сопоставить прочтения"}).click();
        await memory.getByRole("button",{name:"Завершить третье погружение"}).click();
        await page.getByRole("button",{name:"Мои открытия"}).click();
        assert.equal(await page.locator(".diveJournalItem").count(),3);
        assert.equal(await page.locator(".diveJournalSynthesis").count(),1);
        await assertNeutralSurface(page.locator(".diveAtlasJournal"), "opened discovery journal");
        await page.screenshot({path:`${dir}/dive-${viewport.label}-atlas.png`});
        await memory.getByRole("button",{name:"Предыдущий слой"}).click();
        assert.equal(await page.locator(".diveJournalItem").count(),2,"revising a completed room invalidates its old journal entry");
        await memory.getByRole("button",{name:"Семейная преемственность",exact:true}).click();
        await memory.getByRole("button",{name:"Сопоставить прочтения"}).click();
        await memory.getByRole("button",{name:"Завершить третье погружение"}).click();
        assert.equal(await page.locator(".diveJournalItem").count(),3,"the revised discovery replaces the old result");
        await page.goto(base + article + "/dive", {waitUntil:"load"});
        // The modern dive returns through its own link; the legacy room's
        // ".diveStandaloneRead" is covered by the round-trip check.
        await page.getByRole("link", { name: /Вернуться к чтению/ }).click();
        await page.waitForURL(url => url.pathname === article && !url.search);
        await page.locator(".readingOutlineTrigger").waitFor({ state: "visible" });
        assert.equal(await page.locator("h1").count(), 1);
        assert.equal(await page.locator(".articleSection").count(), 1, "opening is the only projected chapter");
        assert.ok(await page.locator("#truman-article-method-title").isVisible());
        assert.equal(await page.locator("#article-verdict").count(), 0);
        assert.equal(await page.locator(".filmReadingAppendix").evaluate(el => el.open), false);
        await page.screenshot({ path: `${dir}/reader-${viewport.label}-entry.png` });

        const paragraph = page.locator("#truman-article-method-2");
        const support = paragraph.locator('a.textRef[href*="#evidence-"]').first();
        await support.click();
        const note = page.locator("dialog.readingNote[open]");
        await note.waitFor();
        assert.match(await note.innerText(), /самолёт/i);
        assert.equal(new URL(page.url()).pathname, article);
        await page.screenshot({ path: `${dir}/reader-${viewport.label}-evidence.png` });
        await page.keyboard.press("Escape");
        await note.waitFor({ state: "hidden" });
        assert.ok(await support.evaluate(el => el === document.activeElement));

        const next = page.locator(".articleReveal a.buttonPrimary");
        const nextUrl = new URL(await next.getAttribute("href"), base);
        await next.click();
        await page.waitForURL(url => url.searchParams.get("spoilers") === nextUrl.searchParams.get("spoilers") && url.hash === nextUrl.hash);
        assert.ok(await page.locator(".articleSection").count() > 1);
        assert.equal(await page.locator("#article-verdict").count(), 0);

        await paragraph.evaluate(el => el.scrollIntoView({ block: "start" }));
        await page.locator(".readingOutlineTrigger").click();
        const activeParagraph = await page.evaluate(() => [...document.querySelectorAll("[data-reading-block]")].filter(el => el.getBoundingClientRect().top <= innerHeight * 0.28).at(-1)?.id);
        assert.ok(activeParagraph, "a paragraph is in the reading position");
        await page.locator(".readingOutlinePanel .readingOutlineFull").click();
        await page.waitForURL(url => url.searchParams.get("spoilers") === "full" && url.hash === "#" + activeParagraph);
        await page.locator("#article-verdict").waitFor({ state: "attached" });
        await page.waitForFunction(id => {
          const el = document.getElementById(id);
          const rect = el?.getBoundingClientRect();
          return rect && rect.top < innerHeight && rect.bottom > 0;
        }, activeParagraph);
        await page.screenshot({ path: `${dir}/reader-${viewport.label}-full-resumed.png` });

        const promise = page.locator("#truman-article-duel-promise");
        const sides = promise.locator(".articleDuelSide");
        assert.equal(await sides.count(), 3);
        for (const side of await sides.all()) {
          await side.locator("summary").click();
          assert.equal(await side.evaluate(el => el.open), true);
          assert.ok(await side.locator("p").isVisible());
        }
        await page.screenshot({ path: `${dir}/reader-${viewport.label}-perspectives.png` });
        assert.equal(await page.locator(".articleSceneStill").count(), 17);
        const duplicateIds = await page.locator(".articleShell [id]").evaluateAll(elements => {
          const seen = new Set(); return elements.map(el => el.id).filter(id => seen.has(id) || !seen.add(id));
        });
        assert.deepEqual(duplicateIds, []);
        // #152 inserted the claim ledger between the argument and its frames, so
        // the invariant is the section and the document order, not adjacency.
        const argumentOrder = await page.evaluate(() => {
          const argument = document.getElementById("truman-article-machine-rain");
          const still = document.getElementById("truman-article-anchor-rain");
          if (!argument || !still) return null;
          return {
            argumentSection: argument.closest("section")?.id ?? null,
            stillSection: still.closest("section")?.id ?? null,
            stillFollows: Boolean(argument.compareDocumentPosition(still) & Node.DOCUMENT_POSITION_FOLLOWING),
          };
        });
        assert.equal(argumentOrder?.stillSection, "truman-article-machine", "rain sits in the machine section");
        assert.equal(argumentOrder?.argumentSection, argumentOrder?.stillSection, "rain and its argument share a section");
        assert.ok(argumentOrder?.stillFollows, "rain follows its own argument");

        for (const id of ["truman-article-craft-windows","truman-article-corrections"]) {
          await page.goto(`${base}${article}?spoilers=full#${id}`, {waitUntil:"load"});
          await page.waitForFunction(target=>document.getElementById(target)?.open===true,id);
          assert.ok(await page.locator(`#${id} table`).isVisible(),"a real evidence deep link reveals its native table");
          await assertNeutralSurface(page.locator(`#${id} .articleTableViewport`), "evidence table frame");
        }
        await page.goto(`${base}${legacyArticle}?spoilers=FULL#truman-article-method-2`, { waitUntil: "load" });
        await page.waitForURL(url => url.pathname === article && url.searchParams.get("spoilers") === "full" && url.hash === "#truman-article-method-2");
        await page.goto(`${base}${article}#evidence-truman-ev-light`, { waitUntil: "load" });
        await page.waitForFunction(() => document.getElementById("film-evidence-appendix")?.open === true);
        assert.ok(await page.locator("#evidence-truman-ev-light").isVisible());
        return { resumed: activeParagraph, legacy: true, viewport: viewport.label };
      }));
  }
  for (const viewport of viewports) {
    await check(`outline ${viewport.label}: real wheel, panel, Escape, every link`, () =>
      withPage({ viewport: { width: viewport.width, height: viewport.height } }, `outline-${viewport.label}`, page => testOutline(page, viewport)));
  }
  for (const source of ["/", "/films"]) {
    for (const input of ["keyboard", "mouse"]) {
      await check(`menu ${source} ${input}: hash, focus, next Tab, history`, () =>
        withPage({ viewport: { width: 390, height: 844 } }, `menu-${source === "/" ? "home" : "films"}-${input}`,
          page => menuNavigation(page, source, input)));
    }
  }
  await check("headlines: article and making retain readable line spacing", async () => {
    const measured = [];
    for (const [label, path] of [["article", `${article}?spoilers=FULL`], ["making", "/films/the-truman-show/making"]]) {
      // These are independent layout checks, not a navigation scenario. Give
      // each document its own observed page and drain it before closing: a
      // forced second goto can interrupt Next's automatic prefetches in WebKit.
      // Page errors still fail the audit, and real menu/history navigation is
      // exercised by the separate checks above and below.
      measured.push(await withPage({ viewport: { width: 390, height: 844 } }, `headline-${label}`, async page => {
        await page.goto(`${base}${path}`, { waitUntil: "load" });
        const title = page.locator("h1.articleTitle");
        const dimensions = await title.evaluate(element => {
          const style = getComputedStyle(element);
          return { fontSize: parseFloat(style.fontSize), lineHeight: parseFloat(style.lineHeight) };
        });
        assert.ok(dimensions.lineHeight / dimensions.fontSize >= 1.15, `${label}: headline line height is too tight`);
        await page.screenshot({ path: `${dir}/headline-${label}.png` });
        return { label, ...dimensions };
      }));
    }
    return measured;
  });
  await check("journal card stays spoiler-free while the catalogue carries the jacket", () =>
    withPage({ viewport: { width: 1440, height: 900 } }, "journal-card-parity", async page => {
      await page.goto(`${base}/#films`, { waitUntil: "load" });
      const card = page.locator(`#films a.filmRow[href="${article}/watch"]`);
      await card.waitFor({state:"visible"});
      // D03: the home reel states status only — never teaser or analysis.
      assert.equal(await card.locator(".filmRowTeaser").count(),0,"journal card must not carry jacket copy");
      assert.equal(await page.locator("#films .filmFilter").count(),0,"one published film needs no search");
      assert.match(await card.innerText(), /опубликовано/i);
      await page.goto(`${base}/films`, { waitUntil: "load" });
      const catalogueCard = page.locator(`a.filmRow[href="${article}"]`);
      const jacket = await catalogueCard.locator(".filmRowTeaser").innerText();
      assert.ok(jacket.trim().length > 0, "the catalogue carries the published jacket");
      assert.ok(await catalogueCard.locator(".filmRowTeaser").isVisible(), "jacket copy is visible in the catalogue");
      return {jacket};
    }));
  await check("studio remains video-free while the reel plays on demand", () =>
    withPage({ viewport: { width: 1440, height: 900 }, reducedMotion:"no-preference" }, "hero-motion", async page => {
      await page.goto(base, { waitUntil:"load" });
      await page.locator(".observatoryHero[data-motion='on']").waitFor();
      assert.equal(await page.locator(".observatoryHero video,.observatoryPicture").count(),0);
      await page.locator(".prologue video[src*='kling-hypnotic-motion.mp4']").first().waitFor({state:"attached"});
      await page.locator("#films").evaluate(el=>el.scrollIntoView({block:"start"}));
      await page.waitForFunction(() => !document.querySelector(".prologue video[src]"));
      const loops = page.locator(".coverReelCard").first().locator("video.coverReelVideo");
      assert.equal(await loops.count(),2);
      await page.locator(".coverReelVideo[src]").first().waitFor({state:"attached",timeout:8000});
      const src=await loops.first().getAttribute("src");
      assert.match(src,/^\/covers\/truman-show-motion\.mp4/);
      return { src };
    }));
  // The MOVIE camera and five letters are vectors. A video or overlaid
  // image would reintroduce the old emblem and bypass the site's motion policy.
  for (const mobile of [false, true]) {
    const label = mobile ? "emblem-static-mobile" : "emblem-hover";
    await check("MOVIE mark: " + (mobile ? "touch and reduced motion" : "hover, coast and stop"), () =>
      withPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        hasTouch: mobile, reducedMotion: mobile ? "reduce" : "no-preference",
      }, label, async page => {
        const obsolete = [];
        page.on("request", r => { if (/caustics-(?:emblem|hover)/.test(r.url())) obsolete.push(r.url()); });
        await page.goto(base, { waitUntil: "load" });
        await page.waitForFunction(reduce => document.documentElement.dataset.reducedMotion === String(reduce), mobile);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        const brand = page.locator(".siteHeader .movieBrand");
        const mark = brand.locator(".movieBrandMark");
        const reels = mark.locator(".movieReel");
        const angles = () => reels.evaluateAll(parts => parts.map(el => el.getAttribute("transform")));
        const bounds = await brand.boundingBox();
        assert.ok(bounds && bounds.width >= 44 && bounds.height >= 44);
        assert.match(await brand.getAttribute("aria-label"), /^MOVIE КИНО · ЧЕЛОВЕК · ИСТИНА/);
        assert.equal(await brand.locator("video,img").count(), 0);
        assert.equal(await reels.count(), 2);
        assert.ok(await mark.locator(".movieWordmark").evaluate(word => {
          const letters = word.querySelector(".movieLetters");
          const text = word.querySelector(".movieTag");
          const a = letters.getBBox(), b = text.getBBox();
          return letters.querySelectorAll(".movieLetter").length === 5 &&
            word.getBoundingClientRect().width >= 100 && b.width > 0 &&
            b.x >= a.x - 1 && b.x + b.width <= a.x + a.width + 1 &&
            text.textContent === "КИНО · ЧЕЛОВЕК · ИСТИНА";
        }), "the MOVIE subtitle stays within the wordmark");
        const initial = await angles();
        if (mobile) {
          await brand.hover();
          await page.waitForTimeout(300);
          assert.equal(await mark.getAttribute("data-motion-allowed"), null);
          assert.equal(await mark.getAttribute("data-active"), null);
          assert.deepEqual(await angles(), initial);
        } else {
          await page.locator(".siteHeader .movieBrandMark[data-motion-allowed]").waitFor();
          await brand.hover();
          await page.waitForFunction(before => {
            const nodes = document.querySelectorAll(".siteHeader .movieBrandMark[data-active] .movieReel");
            return nodes.length === 2 && [...nodes].every((el, i) => el.getAttribute("transform") !== before[i]);
          }, initial);
          await brand.screenshot({path: dir + "/emblem-playing.png"});
          await page.mouse.move(900, 600);
          await page.locator(".siteHeader .movieBrandMark[data-active]").waitFor({ state: "detached" });
          // Allow the inertial animation to slow, then prove it came to rest.
          await page.waitForTimeout(1800);
          const settled = await angles();
          await page.waitForTimeout(300);
          assert.deepEqual(await angles(), settled);
          await brand.hover();
          await page.waitForFunction(before => [...document.querySelectorAll(".siteHeader .movieReel")]
            .some((el, i) => el.getAttribute("transform") !== before[i]), settled);
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.locator(".siteHeader .movieBrandMark[data-motion-allowed]").waitFor({ state: "detached" });
          const frozen = await angles();
          await page.waitForTimeout(300);
          assert.deepEqual(await angles(), frozen, "motion preference stops both reels immediately");
        }
        assert.deepEqual(await brand.boundingBox(), bounds, "motion does not shift the brand link");
        assert.deepEqual(obsolete, []);
        await brand.screenshot({path: dir + "/" + label + ".png"});
      }));
  }
  await check("desktop navigation reselects the journal fragment with keyboard focus", () =>
    withPage({ viewport: { width: 1440, height: 900 } }, "journal-desktop-navigation", async page => {
      await page.goto(`${base}/#films`, { waitUntil: "load" });
      await page.evaluate(()=>window.scrollTo(0,0));
      const link=page.locator('.siteNav a[href="/#films"]');
      await link.focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(()=>document.activeElement?.id==="films");
      const focus=await page.locator("#films").evaluate(el=>({top:el.getBoundingClientRect().top, header:document.querySelector(".siteHeader").getBoundingClientRect().bottom, keyboard:el.matches(":focus-visible"), outline:getComputedStyle(el).outlineStyle, marker:getComputedStyle(el.querySelector("h2"),"::before").borderInlineStartWidth}));
      assert.ok(focus.top>=focus.header-1 && focus.top<900,"journal destination stays below header");
      assert.equal(focus.outline,"none");
      assert.ok(focus.keyboard && parseFloat(focus.marker)>=3,"keyboard destination remains visible");
      await page.keyboard.press("Tab");
      assert.ok(await page.evaluate(()=>document.activeElement?.matches("#films .filmRow")),"next Tab reaches the first film");
      return focus;
    }));
  await check("footer: settings panel is opaque over underlying text", () =>
    withPage({ viewport: { width: 390, height: 844 } }, "footer-settings", async page => {
      await page.goto(`${base}/`, { waitUntil: "load" });
      await page.locator(".experienceControls summary").click();
      const panel = page.locator(".experienceControlsPanel");
      await panel.waitFor({ state: "visible" });
      const { background } = await assertNeutralSurface(panel, "quality settings panel");
      assert.match(background, /^rgb\(\d+,\s*\d+,\s*\d+\)$/, "settings must remain opaque, independently of the editorial palette");
      const summary=page.locator(".experienceControls summary");
      assert.ok(await summary.getByText("Авто",{exact:true}).isVisible(),"normal settings show a human-readable mode");
      await page.screenshot({ path: `${dir}/footer-settings.png` });
      return { background };
    }));
  await check("menu: Escape returns focus; a repeated same-hash link scrolls back to the section", () =>
    withPage({ viewport: { width: 390, height: 844 } }, "menu-repeat", async page => {
      await page.goto(`${base}/#films`, { waitUntil: "load" });
      const trigger = page.locator(".menuButton");
      await trigger.waitFor({ state: "visible" });
      await trigger.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Escape");
      assert.equal(await trigger.getAttribute("aria-expanded"), "false");
      assert.ok(await trigger.evaluate(element => document.activeElement === element));
      await page.mouse.move(10, 400);
      await page.mouse.wheel(0, -900);
      await page.waitForTimeout(150);
      await trigger.click();
      await page.locator('#site-menu a[href="/#films"]').click();
      await page.waitForFunction(() => document.activeElement?.id === "films" && document.querySelector("#films").getBoundingClientRect().top < innerHeight);
      const result = await page.evaluate(() => ({ top: document.querySelector("#films").getBoundingClientRect().top, header: document.querySelector(".siteHeader").getBoundingClientRect().bottom }));
      assert.ok(result.top >= result.header - 1);
      await page.keyboard.press("Tab");
      assert.ok(await page.evaluate(() => Boolean(document.activeElement.closest("#films"))));
      return result;
    }));

  await check("outline mouse: repeated hash and back/forward history", () =>
    withPage({ viewport: { width: 390, height: 844 } }, "outline-mouse-history", async page => {
      await openArticle(page);
      await observeOutlineEvents(page);
      const trigger = page.locator(".readingOutlineTrigger");
      const links = page.locator('.readingOutlinePanel a[href^="#"]');
      const first = await links.first().getAttribute("href");
      const last = await links.last().getAttribute("href");
      const historyBefore = await page.evaluate(() => history.length);
      await trigger.click();
      await links.first().click();
      await waitForOutlineArrival(page, first, { requireVisible: true });
      const historyFirst = await page.evaluate(() => history.length);
      assert.equal(historyFirst, historyBefore + 1, "first outline link must add a history entry");

      // A repeated selection must re-land after real user scrolling, without
      // adding a duplicate history entry for the same fragment.
      await page.mouse.move(8, 400);
      await page.mouse.wheel(0, 1100);
      await page.waitForTimeout(200);
      await trigger.click();
      await links.first().click();
      await waitForOutlineArrival(page, first, { requireVisible: true });
      assert.equal(await page.evaluate(() => history.length), historyFirst, "same-hash click duplicated history");

      await trigger.click();
      await links.last().click();
      await waitForOutlineArrival(page, last, { requireVisible: true });
      assert.equal(await page.evaluate(() => history.length), historyFirst + 1, "different outline link must add a history entry");
      await page.goBack({ waitUntil: "load" });
      await page.waitForFunction(hash => location.hash === hash, first);
      await page.goForward({ waitUntil: "load" });
      await page.waitForFunction(hash => location.hash === hash, last);
      return { first, last, historyBefore, historyFirst, back: first, forward: last };
    }));

  await check("outline keyboard: first and last projected links at every spoiler level", async () => {
    const projections = [];
    for (const level of levels) {
      projections.push(await withPage({ viewport: { width: 390, height: 844 } }, `outline-level-${level}`, async page => {
        await openArticle(page, level);
        await observeOutlineEvents(page);
        const trigger = page.locator(".readingOutlineTrigger");
        const panel = page.locator(".readingOutlinePanel");
        const hashes = await panel.locator('a[href^="#"]').evaluateAll(links => links.map(link => link.hash));
        const sectionIds = await page.locator(".articleSection").evaluateAll(sections => sections.map(section => `#${section.id}`));
        assert.ok(hashes.length > 0, `${level}: projected outline is empty`);
        assert.deepEqual(hashes, sectionIds, `${level}: outline includes a section outside the projection`);
        for (const index of [...new Set([0, hashes.length - 1])]) {
          await trigger.focus();
          await page.keyboard.press("Enter");
          await panel.waitFor({ state: "visible" });
          await tabThroughOutline(page, hashes, index);
          await page.keyboard.press("Enter");
          await waitForOutlineArrival(page, hashes[index], { requireVisible: true });
        }
        return { level, links: hashes.length };
      }));
    }
    return projections;
  });

  if (name === "chromium") {
    await check("outline: modified click opens the projected fragment in a new tab", () =>
      withPage({ viewport: { width: 390, height: 844 } }, "outline-modified-click", async (page, context) => {
        await openArticle(page, "NONE");
        await page.locator(".readingOutlineTrigger").click();
        const hash = await page.locator('.readingOutlinePanel a[href^="#"]').first().getAttribute("href");
        const [newPage] = await Promise.all([
          context.waitForEvent("page"),
          page.locator('.readingOutlinePanel a[href^="#"]').first().click({ modifiers: ["Control"] }),
        ]);
        // The popup event can arrive while the new tab still reports
        // about:blank. Wait for the actual article navigation, including its
        // fragment, before asserting either tab's independent location.
        await newPage.waitForURL(url => url.pathname === article && url.hash === hash,
          { waitUntil: "domcontentloaded", timeout: 12000 });
        const original = new URL(page.url());
        const opened = new URL(newPage.url());
        assert.equal(original.hash, "", "modified click changed the original tab");
        assert.equal(opened.hash, hash);
        assert.equal(opened.searchParams.get("spoilers"), "NONE", "new tab lost the spoiler projection");
        await newPage.close();
        return { original: original.pathname + original.search, opened: opened.pathname + opened.search + opened.hash };
      }));
  }

  await check("outline: delayed fragment completion retains heading focus", () =>
    withPage({ viewport: { width: 390, height: 844 } }, "outline-delayed-hash", async page => {
      // Model a slow browser fragment navigation without replacing the real
      // keyboard test above: the actual hash navigation still runs, later.
      await page.addInitScript(() => {
        document.addEventListener("click", event => {
          const link = event.target instanceof Element ? event.target.closest(".readingOutlinePanel a") : null;
          if (!link || event.defaultPrevented) return;
          event.preventDefault();
          const hash = link.hash;
          window.__finishOutlineFragment = () => { window.location.hash = hash; };
        }, true);
      });
      await openArticle(page);
      await observeOutlineEvents(page);
      const trigger = page.locator(".readingOutlineTrigger");
      const hash = await page.locator('.readingOutlinePanel a[href^="#"]').first().getAttribute("href");
      const headingId = await page.locator(`[id="${hash.slice(1)}"]`).getAttribute("aria-labelledby");
      await trigger.focus();
      await page.keyboard.press("Enter");
      await page.locator(".readingOutlinePanel").waitFor({ state: "visible" });
      await tabThroughOutline(page, [hash], 0);
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => typeof window.__finishOutlineFragment === "function");
      await page.waitForTimeout(100);
      const before = await page.evaluate(() => ({ hash: location.hash, active: document.activeElement?.id }));
      assert.equal(before.hash, "", `the simulated delay did not occur: ${JSON.stringify(before)}`);
      assert.notEqual(before.active, headingId, "focus moved before fragment navigation completed");
      await page.evaluate(() => window.__finishOutlineFragment());
      await waitForOutlineArrival(page, hash, { requireVisible: true });
      return { hash, simulatedDelay: true, before };
    }));

  await check("outline: long-distance and repeated same-hash jumps with motion enabled", () =>
    withPage({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" }, "outline-motion", async page => {
      await openArticle(page);
      await observeOutlineEvents(page);
      await page.locator(".articleVerdictContext").last().locator("summary").scrollIntoViewIfNeeded();
      const trigger = page.locator(".readingOutlineTrigger");
      const first = page.locator('.readingOutlinePanel a[href^="#"]').first();
      const hash = await first.getAttribute("href");
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (attempt) {
          await page.mouse.move(8, 400);
          await page.mouse.wheel(0, 1100);
          await page.waitForTimeout(200);
        }
        await trigger.focus();
        await page.keyboard.press("Enter");
        await page.locator(".readingOutlinePanel").waitFor({ state: "visible" });
        await tabThroughOutline(page, [hash], 0);
        await page.keyboard.press("Enter");
        await waitForOutlineArrival(page, hash, { requireVisible: true, timeout: 6000 });
      }
      return { hash, repeated: true };
    }));

  await check("outline: moving on to a disclosure before the next frame retains keyboard focus", () =>
    withPage({ viewport: { width: 390, height: 844 } }, "outline-next-control", async page => {
      await openArticle(page);
      await page.locator(".readingOutlineTrigger").click();
      const summary = page.locator("#truman-article-craft-windows > summary");
      await summary.evaluate(control => {
        window.addEventListener("hashchange", () => control.focus(), { once: true });
      });
      await page.locator('.readingOutlinePanel a[href^="#"]').first().click();
      await page.waitForFunction(() => location.hash.length > 1);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.ok(await summary.evaluate(el => el === document.activeElement), "chapter navigation stole focus");
      await page.keyboard.press("Enter");
      assert.ok(await summary.evaluate(el => el.parentElement.open), "Enter must still open the selected disclosure");
      return { focusPreserved: true };
    }));

  await check("print media exposes closed support and context without changing screen state", () =>
    withPage({ viewport: { width: 390, height: 844 } }, "print-media", async page => {
      await openArticle(page);
      const details = page.locator(".articleShell details");
      const before = await details.evaluateAll(items => items.map(item => item.open));
      assert.ok(before.length > 2 && before.every(open => !open));
      await page.emulateMedia({ media: "print" });
      for (const selector of [".siteHeader", ".siteFooter", ".skipLink"]) {
        assert.equal(await page.locator(selector).first().evaluate(element => getComputedStyle(element).display), "none", `${selector} must not print`);
      }
      assert.equal(await page.locator(".articleVerdictCore").count(), 0, "decorative verdict renderer is not part of the article");
      assert.ok(await page.locator(".articleVerdictGrid").isVisible(), "textual verdict must print");
      assert.equal(await page.locator(".articleClosing").evaluate(element => getComputedStyle(element).breakInside), "avoid",
        "the editorial kicker, heading and note must stay together when possible");
      const contents = await page.locator(".articleParagraph a.textRef, details.articleVerdictContext li").evaluateAll(items => items.map(item => {
        const rect = item.getBoundingClientRect();
        return { text: item.textContent.trim().slice(0, 100), visible: rect.width > 0 && rect.height > 0 && getComputedStyle(item).visibility === "visible" };
      }));
      assert.ok(contents.length > 10 && contents.every(item => item.visible), JSON.stringify(contents.filter(item => !item.visible)));
      assert.deepEqual(await details.evaluateAll(items => items.map(item => item.open)), before);
      await page.emulateMedia({ media: "screen" });
      assert.ok(!(await page.locator(".articleQualifications li").first().isVisible()));
      return { closedDetails: before.length, printVisibleItems: contents.length };
    }));

  if (name === "chromium") {
    await check("safe-area insets: landscape and portrait controls, text, and panel", async () => {
      const cases = [
        { label: "safe-landscape", viewport: { width: 844, height: 390 }, insets: { top: 24, left: 44, right: 20, bottom: 21 } },
        { label: "safe-portrait", viewport: { width: 390, height: 844 }, insets: { top: 44, left: 20, right: 0, bottom: 34 } },
      ];
      const results = [];
      for (const test of cases) {
        results.push(await withPage({ viewport: test.viewport }, test.label, async (page, context) => {
          const session = await context.newCDPSession(page);
          await session.send("Emulation.setSafeAreaInsetsOverride", { insets: test.insets });
          await openArticle(page);
          await page.locator(".readingOutlineTrigger").click();
          const measurements = await page.evaluate(() => {
            const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
            return { button: rect(".readingOutlineTrigger"), panel: rect(".readingOutlinePanel"), text: rect(".articleHeader"), scrollWidth: document.documentElement.scrollWidth };
          });
          assert.ok(measurements.button.top >= test.insets.top - 1);
          for (const item of [measurements.button, measurements.panel, measurements.text]) {
            assert.ok(item.left >= test.insets.left - 1 && item.right <= test.viewport.width - test.insets.right + 1, `${test.label}: ${JSON.stringify(measurements)}`);
          }
          assert.ok(measurements.panel.bottom <= test.viewport.height - test.insets.bottom + 1);
          assert.ok(measurements.scrollWidth <= test.viewport.width + 1);
          await page.screenshot({ path: `${dir}/${test.label}.png` });
          return { ...test, measurements };
        }));
      }
      return results;
    });
    await check("zoom reflow equivalents at 200% and 400%", async () => {
      const sizes = [{ width: 640, height: 450 }, { width: 320, height: 225 }];
      return Promise.all(sizes.map((viewport, index) => withPage({ viewport, deviceScaleFactor: index === 0 ? 2 : 4 }, `zoom-reflow-${index}`, async page => {
        await openArticle(page);
        await page.locator(".readingOutlineTrigger").click();
        const panel = await page.locator(".readingOutlinePanel").boundingBox();
        const overflow = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
        assert.ok(panel.x >= -1 && panel.x + panel.width <= viewport.width + 1 && panel.y + panel.height <= viewport.height + 1);
        assert.ok(overflow.scrollWidth <= overflow.width + 1);
        await page.keyboard.press("Tab");
        const focused = await page.evaluate(() => {
          const link = document.activeElement;
          return { isLink: link.matches(".readingOutlinePanel a"), link: link.getBoundingClientRect().toJSON(), panel: document.querySelector(".readingOutlinePanel").getBoundingClientRect().toJSON() };
        });
        assert.ok(focused.isLink && focused.link.top >= focused.panel.top - 1 && focused.link.bottom <= focused.panel.bottom + 1,
          `focused link clipped at zoom reflow: ${JSON.stringify(focused)}`);
        await page.screenshot({ path: `${dir}/zoom-reflow-${index === 0 ? 200 : 400}.png` });
        return { viewport, panel, overflow, focused, note: "reflow-equivalent viewport; not an actual browser zoom control" };
      })));
    });

    // Four independent factors are all recorded: light/dark, backgrounds,
    // open/closed, and preserved disclosure state. Inspect PNGs and text later.
    await check("Chromium A4 PDFs: light/dark × backgrounds × open/closed", async () => {
      for (const theme of ["dark", "light"]) {
        for (const background of [false, true]) {
          for (const opened of [false, true]) {
            const file = `${theme}-${background ? "backgrounds" : "no-backgrounds"}-${opened ? "open" : "closed"}.pdf`;
            await withPage({ viewport: { width: 390, height: 844 }, colorScheme: theme }, `pdf-${file}`, async page => {
              await openArticle(page);
              if (opened) await page.locator(".articleQualifications summary").click();
              const item = { level: "FULL", javascript: true, theme, opened };
              await pdf(page, file, item, background);
              if (!pdfManifest.fullSections.length) pdfManifest.fullSections = (await manifest(page)).sections;
            });
          }
        }
      }
      return { files: 8 };
    });
    await check("Chromium A4 PDFs: all spoiler levels, with and without JavaScript", async () => {
      for (const level of levels) {
        for (const javascript of [true, false]) {
          if (level === "FULL" && javascript) continue; // covered by the matrix above
          await withPage({ viewport: { width: 390, height: 844 }, javaScriptEnabled: javascript }, `pdf-${level}-${javascript}`, async page => {
            await page.goto(`${base}${article}?spoilers=${level}`, { waitUntil: "load" });
            if (javascript) await page.locator(".readingOutlineTrigger").waitFor({ state: "visible" });
            else {
              const fallback = page.locator('nav[aria-label="Разделы статьи без JavaScript"]');
              assert.ok(await fallback.isVisible());
              const hashes = await fallback.locator('a[href^="#"]').evaluateAll(links => links.map(link => link.hash));
              const ids = await page.locator(".articleSection").evaluateAll(sections => sections.map(section => `#${section.id}`));
              assert.deepEqual(hashes, ids);
              await fallback.locator('a[href^="#"]').last().click();
              assert.equal(new URL(page.url()).hash, ids.at(-1));
            }
            await pdf(page, `level-${level.toLowerCase()}-${javascript ? "js" : "nojs"}.pdf`, { level, javascript, theme: "dark", opened: false }, false);
          });
        }
      }
      return { files: 9 };
    });
  }

  await check("fallback contents works when scripts are blocked", () =>
    withPage({ viewport: { width: 390, height: 844 }, blockedScripts: true }, "blocked", async page => {
      await page.route("**/*.js", route => route.abort());
      await page.goto(`${base}${article}?spoilers=FULL`, { waitUntil: "domcontentloaded" });
      const fallback = page.locator('nav[aria-label="Разделы статьи без JavaScript"]');
      assert.ok(await fallback.isVisible());
      const hashes = await fallback.locator('a[href^="#"]').evaluateAll(links => links.map(link => link.hash));
      const ids = await page.locator(".articleSection").evaluateAll(sections => sections.map(section => `#${section.id}`));
      assert.deepEqual(hashes, ids);
      await fallback.locator('a[href^="#"]').last().click();
      assert.equal(new URL(page.url()).hash, ids.at(-1));
      return { links: hashes.length };
    }));
} finally {
  await browser.close();
  report.completed = true;
  save();
}
const unexpected = report.requests.filter(request => request.kind === "unexpected");
if (report.pageErrors.length || report.console.length || report.httpErrors.length || unexpected.length) {
  report.failures.push({ label: "browser errors/network", pageErrors: report.pageErrors, pageErrorContexts: report.pageErrorContexts, console: report.console, httpErrors: report.httpErrors, unexpected });
  save();
}
console.log(JSON.stringify({ browser: name, version: report.version, passed: report.results.length, failures: report.failures.length,
  network: Object.groupBy(report.requests, request => request.kind),
  // Excused noise is reported, not swallowed: a run that quietly accumulated
  // skipped console lines or page errors would look cleaner than it was.
  excused: { console: report.expectedConsole.length, pageErrors: report.expectedPageErrors.length },
  output: dir }, null, 2));
if (report.failures.length) process.exitCode = 1;
