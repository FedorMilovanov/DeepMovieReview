// The reading outline at the audit's own wait. Real browser, the audit's sequence for
// /films/the-truman-show?spoilers=full (goto, networkidle, fonts, page scan, both outline
// directions, the landscape block, the decision-map scan, the qualifications disclosure),
// then the wait that failed in hosted CI: after scrollIntoView of the last .articleSection the
// last link of .readingOutlinePanel must carry aria-current="location".
// Nothing here fails on a timeout: at 8 s the page state is written down (which links are
// current, the target rect, scrollY and its maximum, the sticky offsets and the spy's reading
// line, observers and animation frames, the disclosures, the recent events), and the wait
// goes on to 30 s so a slow pass and a never-pass are told apart.
// Usage: node outline-state-probe.mjs BASE_URL [runs=3] [width=1440] [height=900]
//        [contrast=1] [headTree=/tmp/wt-1cac] [outDir=/tmp/outline-probe]
//   contrast=1 runs the audit's rendered-contrast measurement in both scans, 2 only in the
//   decision-map scan, 0 runs axe alone.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const base = (process.argv[2] ?? "http://127.0.0.1:3214").replace(/\/$/, "");
const runs = Number(process.argv[3] ?? 3);
const width = Number(process.argv[4] ?? 1440);
const height = Number(process.argv[5] ?? 900);
const contrast = Number(process.argv[6] ?? 1);
const headTree = process.argv[7] ?? "/tmp/wt-1cac";
const outDir = process.argv[8] ?? "/tmp/outline-probe";
mkdirSync(outDir, { recursive: true });

// The exact lock of the head under test, not whatever this branch resolves.
const require = createRequire(pathToFileURL(`${headTree}/package.json`).href);
const { chromium } = require("playwright-core");
const axe = require("axe-core");
const { renderedContrast, restrictContrastToTargets } =
  await import(pathToFileURL(`${headTree}/scripts/lib/rendered-contrast.mjs`).href);

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });

function instrument() {
  const log = { events: [], raf: { requested: 0, ran: 0, pending: new Set(), long: [] },
    observers: { resize: 0, resizeCallbacks: 0, intersection: 0, mutation: 0 }, samples: [] };
  window.__probe = log;
  const now = () => Math.round(performance.now());
  const push = (type, detail) => { if (log.events.length < 6000) log.events.push({ t: now(), type, ...detail }); };
  const name = element => element ? (element.id || String(element.className || "").split(" ")[0] || element.tagName) : null;

  const nativeScrollIntoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function scrollIntoView(...args) {
    const before = Math.round(window.scrollY);
    const result = nativeScrollIntoView.apply(this, args);
    push("scrollIntoView", { target: name(this), before, after: Math.round(window.scrollY), args: JSON.stringify(args) });
    return result;
  };
  const nativeScrollTo = window.scrollTo.bind(window);
  window.scrollTo = function scrollTo(...args) {
    const before = Math.round(window.scrollY);
    const result = nativeScrollTo(...args);
    push("window.scrollTo", { before, after: Math.round(window.scrollY), args: JSON.stringify(args) });
    return result;
  };
  const nativeRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function requestAnimationFrame(callback) {
    const id = nativeRaf(timestamp => {
      log.raf.pending.delete(id);
      const started = performance.now();
      try { callback(timestamp); } finally {
        const took = performance.now() - started;
        log.raf.ran += 1;
        if (took > 50) log.raf.long.push({ t: now(), ms: Math.round(took) });
      }
    });
    log.raf.requested += 1;
    log.raf.pending.add(id);
    return id;
  };
  if (typeof ResizeObserver !== "undefined") {
    const NativeResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class extends NativeResizeObserver {
      constructor(callback) {
        super((entries, observer) => { log.observers.resizeCallbacks += 1; push("resize-observer", { entries: entries.length }); callback(entries, observer); });
        log.observers.resize += 1;
      }
    };
  }
  if (typeof IntersectionObserver !== "undefined") {
    const NativeIntersectionObserver = window.IntersectionObserver;
    window.IntersectionObserver = class extends NativeIntersectionObserver { constructor(...args) { super(...args); log.observers.intersection += 1; } };
  }
  if (typeof MutationObserver !== "undefined") {
    const NativeMutationObserver = window.MutationObserver;
    window.MutationObserver = class extends NativeMutationObserver { constructor(...args) { super(...args); log.observers.mutation += 1; } };
  }
  for (const type of ["scroll", "resize", "hashchange", "keydown", "pointerdown", "focusin", "toggle", "transitionend", "animationend"]) {
    window.addEventListener(type, event => push(type, { target: name(event.target), key: event.key }), { capture: true, passive: true });
  }
  // A timer, not an animation frame: sampling must not keep the page rendering.
  setInterval(() => {
    if (log.samples.length >= 6000) return;
    const sections = document.querySelectorAll(".articleSection");
    const last = sections[sections.length - 1];
    const panel = document.querySelector(".readingOutlinePanel");
    const current = panel?.querySelector('[aria-current="location"]');
    const lastChild = panel?.querySelector("a:last-child");
    log.samples.push({
      t: now(),
      y: Math.round(window.scrollY),
      max: Math.round(document.documentElement.scrollHeight - window.innerHeight),
      top: last ? Math.round(last.getBoundingClientRect().top) : null,
      current: current ? current.getAttribute("href") : null,
      lastChild: lastChild ? lastChild.getAttribute("href") : null,
      lastChildCurrent: lastChild?.getAttribute("aria-current") === "location",
      pending: log.raf.pending.size,
      visibility: document.visibilityState,
    });
  }, 100);
}

async function snapshot(page, label) {
  return page.evaluate(label => {
    const log = window.__probe;
    const sections = [...document.querySelectorAll(".articleSection")];
    const last = sections[sections.length - 1];
    const first = sections[0];
    const panel = document.querySelector(".readingOutlinePanel");
    const trigger = document.querySelector(".readingOutlineTrigger");
    const root = document.querySelector(".readingOutline");
    const header = document.querySelector(".siteHeader");
    const rect = element => element ? (({ top, bottom, left, right, width, height }) => ({ top, bottom, left, right, width, height }))(element.getBoundingClientRect()) : null;
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const margin = first ? parseFloat(getComputedStyle(first).scrollMarginBlockStart) || 0 : 0;
    const line = Math.min(window.innerHeight - 1, Math.max(window.innerHeight * 0.28, padding + margin + 1));
    const links = panel ? [...panel.querySelectorAll("a")].map(link => ({ href: link.getAttribute("href"), current: link.getAttribute("aria-current"), lastChild: link === panel.querySelector("a:last-child") })) : [];
    const currentIds = links.filter(link => link.current === "location").map(link => link.href);
    const lastChild = panel?.querySelector("a:last-child");
    const analysis = document.querySelector(".articleAnalysis");
    const qualifications = document.querySelector("#article-verdict .articleQualifications");
    return {
      label,
      at: Math.round(performance.now()),
      activeIds: currentIds,
      lastChildHref: lastChild?.getAttribute("href") ?? null,
      lastChildCurrent: lastChild?.getAttribute("aria-current") === "location",
      lastSection: last ? { id: last.id, rect: rect(last), topAboveLine: last.getBoundingClientRect().top <= line } : null,
      firstSection: first ? { id: first.id, rect: rect(first) } : null,
      sectionCount: sections.length,
      scroll: { y: Math.round(window.scrollY), max: Math.round(document.documentElement.scrollHeight - window.innerHeight),
        innerWidth: window.innerWidth, innerHeight: window.innerHeight, scrollHeight: document.documentElement.scrollHeight },
      readingLine: { line, scrollPaddingTop: padding, firstScrollMarginBlockStart: margin, formula: "min(innerHeight-1, max(innerHeight*0.28, padding+margin+1))" },
      sticky: { header: rect(header), outlineRoot: rect(root), outlinePanel: rect(panel),
        outlinePosition: root ? getComputedStyle(root).position : null, panelPosition: panel ? getComputedStyle(panel).position : null,
        htmlScrollBehavior: getComputedStyle(document.documentElement).scrollBehavior },
      disclosures: { analysisOpen: analysis?.open ?? null, qualificationsOpen: qualifications?.open ?? null,
        triggerExpanded: trigger?.getAttribute("aria-expanded") ?? null,
        activeElement: document.activeElement ? (document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : null },
      panelTail: panel ? [...panel.children].slice(-3).map(child => ({ tag: child.tagName, className: String(child.className || ""), id: child.id || null })) : null,
      panelLinks: links.length,
      observers: { ...log.observers },
      raf: { requested: log.raf.requested, ran: log.raf.ran, pending: log.raf.pending.size, long: log.raf.long.slice(-10) },
      visibility: document.visibilityState,
      focused: document.hasFocus(),
      events: log.events.slice(-60),
    };
  }, label);
}

const outlineWait = id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute("aria-current") === "location";
const lastChildWait = () => document.querySelector(".readingOutlinePanel a:last-child")?.getAttribute("aria-current") === "location";

async function waitFor(page, predicate, argument, label, timings) {
  const started = Date.now();
  try {
    await page.waitForFunction(predicate, argument, { timeout: 8000 });
    timings[label] = { ok: true, ms: Date.now() - started };
    return;
  } catch {
    const at8 = await snapshot(page, `${label}: 8 s`);
    try {
      await page.waitForFunction(predicate, argument, { timeout: 22000 });
      timings[label] = { ok: true, ms: Date.now() - started, slow: true, at8 };
    } catch {
      timings[label] = { ok: false, ms: Date.now() - started, at8, at30: await snapshot(page, `${label}: 30 s`) };
    }
  }
}

for (let run = 0; run < runs; run += 1) {
  const id = `probe-${width}-${run}`;
  const context = await browser.newContext({ viewport: { width, height }, locale: "ru-RU" });
  await context.addInitScript(instrument);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const timings = {};
  const started = Date.now();
  const mark = (label, from) => { timings[label] = Date.now() - from; };
  const scan = async (state, scope = "document") => {
    const from = Date.now();
    await page.waitForFunction(root => {
      const element = root === "document" ? document.documentElement : document.querySelector(root);
      if (!element) return true;
      const running = element.getAnimations({ subtree: true }).filter(animation =>
        animation.playState === "running" && Number.isFinite(animation.effect?.getComputedTiming().endTime));
      return running.length === 0;
    }, scope, { timeout: 5000 }).catch(() => {});
    await page.addScriptTag({ content: axe.source });
    const result = await page.evaluate(async scope => window.axe.run(scope === "document" ? document : document.querySelector(scope), {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
      rules: { "label-content-name-mismatch": { enabled: true } },
    }), scope);
    writeFileSync(`${outDir}/${id}-${state}.json`, JSON.stringify(result, null, 2));
    let assessment = null;
    const withContrast = contrast === 1 || (contrast === 2 && state === "decision-open");
    if (withContrast) {
      const nodes = result.incomplete.filter(rule => rule.id === "color-contrast").flatMap(rule => rule.nodes);
      if (nodes.length) {
        const bounded = restrictContrastToTargets(scope, false);
        assessment = await renderedContrast(page, nodes, `${outDir}/paint-pairs`, `${id}-${state}`, { restrictToTargetBounds: bounded });
        writeFileSync(`${outDir}/${id}-${state}-rendered.json`, JSON.stringify(assessment, null, 2));
      }
    }
    mark(`scan:${state}`, from);
    return { violations: result.violations.length, incomplete: result.incomplete.length, contrastNodes: assessment ? assessment.ranges?.length ?? null : null,
      contrastPass: assessment ? assessment.pass : null };
  };

  try {
    let from = Date.now();
    await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 15000 });
    mark("goto", from); from = Date.now();
    await page.waitForLoadState("networkidle", { timeout: 8000 });
    mark("networkidle", from); from = Date.now();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
    mark("interactive", from); from = Date.now();
    timings.scanPage = await scan("page");
    await page.screenshot({ path: `${outDir}/${id}.png` });

    const sectionCount = await page.locator(".articleSection").count();
    const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
    for (const index of [sectionCount - 1, 0]) {
      const section = page.locator(".articleSection").nth(index);
      const sectionId = await section.getAttribute("id");
      from = Date.now();
      await section.evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
      await waitFor(page, outlineWait, sectionId, `direction:${index === 0 ? "last" : "first"}`, timings);
    }
    if (width === 1440) {
      from = Date.now();
      await page.setViewportSize({ width: 900, height: 320 });
      for (const index of [sectionCount - 1, Math.floor(sectionCount / 2), 0]) {
        const section = page.locator(".articleSection").nth(index);
        const sectionId = await section.getAttribute("id");
        await section.evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
        await waitFor(page, outlineWait, sectionId, `landscape:${index}`, timings);
      }
      await outline.focus(); await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector(".readingOutlineTrigger")?.getAttribute("aria-expanded") === "true");
      await page.screenshot({ path: `${outDir}/${id}-landscape-outline.png` });
      await page.keyboard.press("Escape");
      await page.setViewportSize({ width, height });
      mark("landscape", from);
    }
    from = Date.now();
    const analysis = page.locator(".articleAnalysis");
    if (await analysis.count()) {
      await analysis.locator("summary").focus();
      await page.keyboard.press("Enter");
      timings.scanDecision = await scan("decision-open", ".articleAnalysis");
      await page.keyboard.press("Enter");
    }
    const qualifications = page.locator("#article-verdict .articleQualifications");
    if (await qualifications.count()) {
      await qualifications.locator("summary").focus();
      await page.keyboard.press("Enter");
      await qualifications.locator("summary").focus();
      await page.keyboard.press("Enter");
    }
    mark("disclosures", from);

    // The audit's wait.
    from = Date.now();
    await page.locator(".articleSection").last().evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
    const immediately = await snapshot(page, "after scrollIntoView");
    await waitFor(page, lastChildWait, null, "lastChild", timings);
    const atEnd = await snapshot(page, "end");
    mark("lastChildTotal", from);

    const samples = await page.evaluate(() => window.__probe.samples);
    const scrollEvent = [...(immediately.events ?? [])].reverse().find(event => event.type === "scrollIntoView");
    const fromT = scrollEvent ? scrollEvent.t : immediately.at;
    const since = samples.filter(sample => sample.t >= fromT - 50).slice(0, 400);
    const firstTrue = since.find(sample => sample.lastChildCurrent);
    const row = {
      run, id, width, height, contrast, totalMs: Date.now() - started, timings, errors,
      lastChild: timings.lastChild, immediately: { at: immediately.at, activeIds: immediately.activeIds, lastChildHref: immediately.lastChildHref,
        lastChildCurrent: immediately.lastChildCurrent, lastSection: immediately.lastSection, scroll: immediately.scroll, readingLine: immediately.readingLine,
        sticky: immediately.sticky, disclosures: immediately.disclosures, raf: immediately.raf, observers: immediately.observers, visibility: immediately.visibility, focused: immediately.focused },
      end: { at: atEnd.at, activeIds: atEnd.activeIds, lastChildCurrent: atEnd.lastChildCurrent, lastSection: atEnd.lastSection, scroll: atEnd.scroll, raf: atEnd.raf,
        disclosures: atEnd.disclosures, panelTail: atEnd.panelTail, panelLinks: atEnd.panelLinks },
      sinceScrollIntoView: { firstSample: since[0] ?? null, firstLastChildCurrent: firstTrue ? { t: firstTrue.t, afterMs: firstTrue.t - fromT } : null,
        samples: since.filter((_, index) => index % 5 === 0).slice(0, 80) },
    };
    writeFileSync(`${outDir}/${id}-summary.json`, JSON.stringify(row, null, 2));
    console.log(JSON.stringify({ run, lastChild: { ok: row.lastChild.ok, ms: row.lastChild.ms, slow: row.lastChild.slow ?? false },
      activeIds: immediately.activeIds, lastChildHref: immediately.lastChildHref, top: immediately.lastSection?.rect?.top, line: immediately.readingLine.line,
      y: immediately.scroll.y, max: immediately.scroll.max, raf: immediately.raf, timings, errors: errors.length }));
  } catch (error) {
    console.log(JSON.stringify({ run, error: error.message, timings, errors }));
  } finally {
    await context.close();
  }
}
await browser.close();
