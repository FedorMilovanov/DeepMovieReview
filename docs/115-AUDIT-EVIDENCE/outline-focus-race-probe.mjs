// Is the reading-outline failure a race between the audit's focus() on the
// qualifications <summary> (a smooth scroll under html{scroll-behavior:smooth})
// and the instant scrollIntoView that follows it? Replays the audit's exact
// 1440 px sequence and records every focus()/scrollIntoView call, every scroll
// event and a 10 ms trace of scrollY, the last section's top and transform.
// usage: node outline-focus-race-probe.mjs <base> <headTree> <outDir> <variants,comma> <runs>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [base = "http://127.0.0.1:3214", headTree = "/tmp/wt-1cac", outDir = "/tmp/outline-race",
  variantsArg = "audit,audit-scan,prevent-scroll,settle,auto-behavior,no-disclosures", runsArg = "3"] = process.argv.slice(2);
const variants = variantsArg.split(",").map(value => value.trim()).filter(Boolean);
const runs = Number(runsArg);
mkdirSync(outDir, { recursive: true });
const require = createRequire(pathToFileURL(`${headTree}/package.json`).href);
const { chromium } = require("playwright-core");
const axe = require("axe-core");

function instrument() {
  const log = { events: [], focus: [], calls: [], frames: [], recording: true };
  window.__probe = log;
  const now = () => Math.round(performance.now() * 10) / 10;
  const name = element => element ? (element.id || String(element.className?.baseVal ?? element.className ?? "").split(" ")[0] || element.tagName) : null;
  const docRect = element => { const r = element.getBoundingClientRect(); return { top: Math.round((r.top + window.scrollY) * 100) / 100, bottom: Math.round((r.bottom + window.scrollY) * 100) / 100, height: Math.round(r.height * 100) / 100 }; };
  const nativeFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function focus(...args) {
    const before = window.scrollY;
    const rect = docRect(this);
    const result = nativeFocus.apply(this, args);
    log.focus.push({ t: now(), target: name(this), preventScroll: Boolean(args[0]?.preventScroll), before: Math.round(before), after: Math.round(window.scrollY), rect });
    return result;
  };
  const nativeScrollIntoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function scrollIntoView(...args) {
    const before = window.scrollY;
    const rect = docRect(this);
    const result = nativeScrollIntoView.apply(this, args);
    log.calls.push({ t: now(), epoch: Date.now(), target: name(this), before: Math.round(before), after: Math.round(window.scrollY), rect, args: JSON.stringify(args) });
    return result;
  };
  window.addEventListener("scroll", () => { if (log.events.length < 4000) log.events.push({ t: now(), type: "scroll", y: Math.round(window.scrollY * 100) / 100 }); }, { capture: true, passive: true });
  for (const type of ["resize", "keydown", "focusin", "toggle"]) {
    window.addEventListener(type, event => { if (log.events.length < 4000) log.events.push({ t: now(), type, target: name(event.target), key: event.key }); }, { capture: true, passive: true });
  }
  setInterval(() => {
    if (!log.recording || log.frames.length >= 3000) return;
    const sections = document.querySelectorAll(".articleSection");
    const last = sections[sections.length - 1];
    const panel = document.querySelector(".readingOutlinePanel");
    const current = panel?.querySelector('[aria-current="location"]');
    const lastChild = panel?.querySelector("a:last-child");
    const rect = last?.getBoundingClientRect();
    const transform = last ? getComputedStyle(last).transform : null;
    log.frames.push({ t: now(), y: Math.round(window.scrollY * 100) / 100, top: rect ? Math.round(rect.top * 100) / 100 : null,
      tf: transform && transform !== "none" ? (transform.match(/matrix\(([^,]+),/) ?? [null, transform])[1] : null,
      current: current ? current.getAttribute("href") : null, lastChildCurrent: lastChild?.getAttribute("aria-current") === "location" });
  }, 10);
}

const outlineWait = id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute("aria-current") === "location";
const lastChildWait = () => document.querySelector(".readingOutlinePanel a:last-child")?.getAttribute("aria-current") === "location";
const waitFor = (page, predicate, argument, timeout) => page.waitForFunction(predicate, argument, { timeout }).then(() => true, () => false);

const VARIANTS = {
  "audit": {},
  "audit-scan": { scan: true },
  "prevent-scroll": { preventScroll: true },
  "settle": { settle: 700 },
  "auto-behavior": { autoBehavior: true },
  "no-disclosures": { skipDisclosures: true },
  // Mechanism bisection by injected style only (the product tree stays untouched).
  "no-anchor": { skipDisclosures: true, style: "*{overflow-anchor:none !important}" },
  "no-section-anim": { skipDisclosures: true, style: ".sectionRule{animation:none !important}" },
  "no-figure-anim": { skipDisclosures: true, style: ".articleIllustration{animation:none !important}" },
  "no-anim": { skipDisclosures: true, style: ".sectionRule,.articleIllustration{animation:none !important}" },
  "landscape-prevent": { skipDisclosures: true, landscapeFocus: "prevent" },
  "audit-scan-prevent": { scan: true, landscapeFocus: "prevent" },
  // Byte-for-byte the audit's steps: axe page scan, landscape screenshot, one focus per disclosure.
  "audit-exact": { scan: true, landscapeShot: true, auditExact: true },
  "audit-exact-prevent": { scan: true, landscapeShot: true, auditExact: true, landscapeFocus: "prevent" },
  "landscape-no-open": { skipDisclosures: true, landscapeFocus: "none" },
  "no-anchor-audit": { style: "*{overflow-anchor:none !important}" },
  "no-anim-audit": { style: ".sectionRule,.articleIllustration{animation:none !important}" },
};

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const variant of variants) {
  const options = VARIANTS[variant];
  if (!options) { console.log(JSON.stringify({ variant, error: "unknown variant" })); continue; }
  for (let run = 0; run < runs; run += 1) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
    await context.addInitScript(instrument);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const timings = {};
    try {
      await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 15000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
      // RACE_TRACE=2 traces the whole sequence (to find what requests the smooth scroll); RACE_TRACE=1 only the final step.
      const traceMode = process.env.RACE_TRACE;
      if (traceMode === "2") await browser.startTracing(page, { categories: ["blink", "cc", "devtools.timeline", "disabled-by-default-devtools.timeline", "benchmark", "viz"] });
      if (options.autoBehavior) await page.addStyleTag({ content: "html{scroll-behavior:auto !important}" });
      if (options.style) await page.addStyleTag({ content: options.style });
      if (options.scan) {
        await page.waitForFunction(() => document.documentElement.getAnimations({ subtree: true }).filter(a => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime)).length === 0, null, { timeout: 5000 }).catch(() => {});
        await page.addScriptTag({ content: axe.source });
        await page.evaluate(async () => { await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } }); });
        timings.scan = true;
      }
      const sectionCount = await page.locator(".articleSection").count();
      const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
      for (const index of [sectionCount - 1, 0]) {
        const section = page.locator(".articleSection").nth(index);
        const sectionId = await section.getAttribute("id");
        await section.evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
        timings[`direction:${index}`] = await waitFor(page, outlineWait, sectionId, 8000);
      }
      await page.setViewportSize({ width: 900, height: 320 });
      for (const index of [sectionCount - 1, Math.floor(sectionCount / 2), 0]) {
        const section = page.locator(".articleSection").nth(index);
        const sectionId = await section.getAttribute("id");
        await section.evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
        timings[`landscape:${index}`] = await waitFor(page, outlineWait, sectionId, 8000);
      }
      if (options.landscapeFocus === "none") {
        // no focus, no panel
      } else {
        if (options.landscapeFocus === "prevent") await outline.evaluate(element => element.focus({ preventScroll: true }));
        else await outline.focus();
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => document.querySelector(".readingOutlineTrigger")?.getAttribute("aria-expanded") === "true");
        // The audit takes a screenshot of the open panel here (accessibility-audit.mjs:310).
        if (options.landscapeShot) await page.screenshot({ path: `${outDir}/${variant}-${run}-landscape-outline.png` });
        await page.keyboard.press("Escape");
      }
      await page.setViewportSize({ width: 1440, height: 900 });

      const analysis = page.locator(".articleAnalysis");
      if (await analysis.count()) {
        await analysis.locator("summary").focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("Enter");
      }
      const qualifications = page.locator("#article-verdict .articleQualifications");
      if (!options.skipDisclosures && await qualifications.count()) {
        if (options.preventScroll) await qualifications.locator("summary").evaluate(element => element.focus({ preventScroll: true }));
        else await qualifications.locator("summary").focus();
        await page.keyboard.press("Enter");
        timings.qualificationsOpen = await qualifications.evaluate(element => element.open);
        timings.qualificationsItems = await qualifications.locator("li").count();
        if (!options.auditExact) await qualifications.locator("summary").focus();
        await page.keyboard.press("Enter");
        timings.qualificationsClosed = await qualifications.evaluate(element => element.open) === false;
      }
      if (options.settle) await page.waitForTimeout(options.settle);

      const tracing = traceMode === "1";
      if (tracing) await browser.startTracing(page, { categories: ["blink", "cc", "devtools.timeline", "disabled-by-default-devtools.timeline", "benchmark", "viz"] });
      const from = Date.now();
      await page.locator(".articleSection").last().evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
      const ok = await waitFor(page, lastChildWait, null, 4000);
      const waited = Date.now() - from;
      await page.waitForTimeout(400);
      if (traceMode) writeFileSync(`${outDir}/${variant}-${run}-trace.json`, JSON.stringify(await browser.stopTracing()));
      const collected = await page.evaluate(() => {
        const log = window.__probe;
        const name = element => element ? (element.id || String(element.className?.baseVal ?? element.className ?? "").split(" ")[0] || element.tagName) : null;
        const last = [...document.querySelectorAll(".articleSection")].pop();
        const panel = document.querySelector(".readingOutlinePanel");
        const summary = document.querySelector("#article-verdict .articleQualifications > summary");
        const rect = element => { const r = element.getBoundingClientRect(); return { top: Math.round(r.top * 100) / 100, bottom: Math.round(r.bottom * 100) / 100, docTop: Math.round((r.top + window.scrollY) * 100) / 100 }; };
        return { frames: log.frames, focus: log.focus, calls: log.calls, events: log.events,
          end: { y: window.scrollY, max: document.documentElement.scrollHeight - window.innerHeight, lastTop: last.getBoundingClientRect().top, last: rect(last), summary: summary ? rect(summary) : null,
            transform: getComputedStyle(last).transform, current: panel?.querySelector('[aria-current="location"]')?.getAttribute("href") ?? null,
            lastChild: panel?.querySelector("a:last-child")?.getAttribute("href") ?? null, activeElement: name(document.activeElement), scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior } };
      });
      const call = collected.calls[collected.calls.length - 1];
      const frames = collected.frames;
      const fromT = call ? call.t : 0;
      const after = frames.filter(frame => frame.t >= fromT - 120 && frame.t <= fromT + 1200);
      const changes = [];
      let previous = null;
      for (const frame of frames) {
        if (!previous || previous.y !== frame.y || previous.top !== frame.top || previous.tf !== frame.tf || previous.current !== frame.current) changes.push(frame);
        previous = frame;
      }
      const result = { variant, run, ok, waited, timings, errors, call, focus: collected.focus, end: collected.end,
        firstCurrent: frames.find(frame => frame.lastChildCurrent && frame.t >= fromT)?.t ?? null,
        changes: changes.slice(-70), events: collected.events.slice(-60), around: after.filter((_, index) => index % 4 === 0) };
      writeFileSync(`${outDir}/${variant}-${run}.json`, JSON.stringify({ ...result, allFrames: frames }, null, 1));
      console.log(JSON.stringify({ variant, run, ok, waited, callEpoch: call?.epoch ?? null, y: collected.end.y, max: collected.end.max, lastTop: Math.round(collected.end.lastTop * 100) / 100,
        callBefore: call?.before, callAfter: call?.after, focus: collected.focus.map(f => ({ target: f.target, preventScroll: f.preventScroll, before: f.before, after: f.after, rect: f.rect })),
        endSummary: collected.end.summary, transform: collected.end.transform, current: collected.end.current, lastChild: collected.end.lastChild, errors: errors.length }));
    } catch (error) {
      console.log(JSON.stringify({ variant, run, error: error.message, timings, errors }));
    } finally {
      await context.close();
    }
  }
}
await browser.close();
