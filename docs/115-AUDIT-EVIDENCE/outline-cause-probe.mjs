// Which step of accessibility-audit.mjs turns the last outline link's
// aria-current from "set" into "never set", and what moves the last section?
// Each variant is a fresh context that replays a subset of the audit's steps
// and then performs the audit's final scroll + wait. Around that final scroll
// it records scrollY / scrollHeight / the last section's document top every
// 10 ms (a timer, so the probe does not keep the page rendering) and diffs a
// full layout snapshot taken just before and 2.5 s after it.
// usage: node outline-cause-probe.mjs <base> <width> <height> <headTree> <outDir> <variants,comma> <runs>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [base = "http://127.0.0.1:3214", widthArg = "1440", heightArg = "900", headTree = "/tmp/wt-1cac",
  outDir = "/tmp/outline-cause", variantsArg = "full,no-landscape,no-disclosures,direction-only,plain", runsArg = "1"] = process.argv.slice(2);
const width = Number(widthArg);
const height = Number(heightArg);
const variants = variantsArg.split(",").map(value => value.trim()).filter(Boolean);
const runs = Number(runsArg);
mkdirSync(outDir, { recursive: true });

const require = createRequire(pathToFileURL(`${headTree}/package.json`).href);
const { chromium } = require("playwright-core");

const VARIANTS = {
  "full": { direction: true, landscape: true, disclosures: true },
  "no-landscape": { direction: true, landscape: false, disclosures: true },
  "no-disclosures": { direction: true, landscape: true, disclosures: false },
  "direction-only": { direction: true, landscape: false, disclosures: false },
  "landscape-only": { direction: false, landscape: true, disclosures: false },
  "disclosures-only": { direction: false, landscape: false, disclosures: true },
  "plain": { direction: false, landscape: false, disclosures: false },
};

function instrument() {
  const log = { events: [], calls: [], frames: [], recording: false };
  window.__probe = log;
  const now = () => Math.round(performance.now() * 10) / 10;
  const name = element => element ? (element.id || String(element.className?.baseVal ?? element.className ?? "").split(" ")[0] || element.tagName) : null;
  const lastSection = () => { const sections = document.querySelectorAll(".articleSection"); return sections[sections.length - 1] ?? null; };
  const nativeScrollIntoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function scrollIntoView(...args) {
    const before = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const result = nativeScrollIntoView.apply(this, args);
    log.calls.push({ t: now(), target: name(this), before: Math.round(before), after: Math.round(window.scrollY),
      maxBefore: Math.round(max), maxAfter: Math.round(document.documentElement.scrollHeight - window.innerHeight), args: JSON.stringify(args) });
    return result;
  };
  for (const type of ["scroll", "resize", "keydown", "focusin", "toggle", "transitionend", "animationend"]) {
    window.addEventListener(type, event => { if (log.events.length < 4000) log.events.push({ t: now(), type, target: name(event.target), key: event.key }); }, { capture: true, passive: true });
  }
  setInterval(() => {
    if (!log.recording || log.frames.length >= 600) return;
    const last = lastSection();
    const panel = document.querySelector(".readingOutlinePanel");
    const current = panel?.querySelector('[aria-current="location"]');
    const lastChild = panel?.querySelector("a:last-child");
    const rect = last?.getBoundingClientRect();
    log.frames.push({ t: now(), y: Math.round(window.scrollY * 100) / 100, sh: document.documentElement.scrollHeight,
      docTop: rect ? Math.round((rect.top + window.scrollY) * 100) / 100 : null, top: rect ? Math.round(rect.top * 100) / 100 : null,
      current: current ? current.getAttribute("href") : null, lastChildCurrent: lastChild?.getAttribute("aria-current") === "location" });
  }, 10);
}

// In-page layout inventory: document top and height of every rendered HTML
// element outside SVG internals, keyed by its position in `body *`.
function layoutSnapshot() {
  const all = document.querySelectorAll("body *");
  const rows = [];
  for (let index = 0; index < all.length; index += 1) {
    const element = all[index];
    if (element instanceof SVGElement && element.tagName.toLowerCase() !== "svg") continue;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    let owner = element.parentElement;
    while (owner && !owner.id) owner = owner.parentElement;
    let pinned = false;
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const position = getComputedStyle(node).position;
      if (position === "fixed" || position === "sticky") { pinned = true; break; }
    }
    rows.push([index, element.tagName, element.id || "", String(element.className?.baseVal ?? element.className ?? "").split(" ").slice(0, 3).join("."),
      Math.round((rect.top + window.scrollY) * 100) / 100, Math.round(rect.height * 100) / 100, owner ? owner.id : "", pinned ? 1 : 0]);
  }
  const resources = performance.getEntriesByType("resource").map(entry => `${entry.initiatorType} ${entry.name.split("/").slice(-2).join("/")} ${Math.round(entry.startTime)}`);
  const sections = [...document.querySelectorAll(".articleSection")];
  const last = sections[sections.length - 1];
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const margin = sections[0] ? parseFloat(getComputedStyle(sections[0]).scrollMarginBlockStart) || 0 : 0;
  const line = Math.min(window.innerHeight - 1, Math.max(window.innerHeight * 0.28, padding + margin + 1));
  const panel = document.querySelector(".readingOutlinePanel");
  const current = panel?.querySelector('[aria-current="location"]');
  const lastChild = panel?.querySelector("a:last-child");
  return {
    at: Math.round(performance.now()), y: window.scrollY, sh: document.documentElement.scrollHeight, innerHeight: window.innerHeight,
    line, padding, margin, lastId: last?.id ?? null, lastTop: last ? last.getBoundingClientRect().top : null,
    current: current ? current.getAttribute("href") : null, lastChildHref: lastChild?.getAttribute("href") ?? null,
    lastChildCurrent: lastChild?.getAttribute("aria-current") === "location", rows,
    fonts: { status: document.fonts.status, size: document.fonts.size, loading: [...document.fonts].filter(face => face.status === "loading").map(face => `${face.family} ${face.weight} ${face.style}`) },
    resources: resources.slice(-12), resourceCount: resources.length,
  };
}

function diffLayouts(before, after) {
  const map = new Map(before.rows.map(row => [row[0], row]));
  const changed = [];
  const added = [];
  for (const row of after.rows) {
    const old = map.get(row[0]);
    if (!old) { if (!row[7]) added.push(row); continue; }
    if (old[1] !== row[1] || old[7]) continue;
    const dTop = Math.round((row[4] - old[4]) * 100) / 100;
    const dHeight = Math.round((row[5] - old[5]) * 100) / 100;
    if (Math.abs(dTop) > 0.5 || Math.abs(dHeight) > 0.5) changed.push({ index: row[0], tag: row[1], id: row[2], className: row[3], owner: row[6], dTop, dHeight, height: row[5] });
  }
  const removed = before.rows.filter(row => !row[7] && !after.rows.some(candidate => candidate[0] === row[0]));
  const shifts = changed.filter(row => row.dTop !== 0).sort((a, b) => a.index - b.index);
  const heights = changed.filter(row => row.dHeight !== 0).sort((a, b) => a.index - b.index);
  return {
    before: { y: before.y, sh: before.sh, lastTop: before.lastTop, current: before.current, fonts: before.fonts, resourceCount: before.resourceCount },
    after: { y: after.y, sh: after.sh, lastTop: after.lastTop, current: after.current, fonts: after.fonts, resourceCount: after.resourceCount, resources: after.resources },
    dScrollHeight: after.sh - before.sh, dLastTop: Math.round((after.lastTop - before.lastTop) * 100) / 100,
    changedCount: changed.length, addedCount: added.length, removedCount: removed.length,
    firstShift: shifts.slice(0, 12), byHeight: heights.slice(0, 30),
    added: added.slice(0, 12).map(row => ({ index: row[0], tag: row[1], id: row[2], className: row[3], owner: row[6], top: row[4], height: row[5] })),
    removed: removed.slice(0, 12).map(row => ({ index: row[0], tag: row[1], id: row[2], className: row[3], owner: row[6], top: row[4], height: row[5] })),
  };
}

const outlineWait = id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute("aria-current") === "location";
const lastChildWait = () => document.querySelector(".readingOutlinePanel a:last-child")?.getAttribute("aria-current") === "location";
const waitFor = (page, predicate, argument, timeout) => page.waitForFunction(predicate, argument, { timeout }).then(() => true, () => false);

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const variant of variants) {
  const steps = VARIANTS[variant];
  if (!steps) { console.log(JSON.stringify({ variant, error: "unknown variant" })); continue; }
  for (let run = 0; run < runs; run += 1) {
    const id = `cause-${variant}-${width}-${run}`;
    const context = await browser.newContext({ viewport: { width, height }, locale: "ru-RU" });
    await context.addInitScript(instrument);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const timings = {};
    try {
      let from = Date.now();
      await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 15000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
      timings.load = Date.now() - from;

      const sectionCount = await page.locator(".articleSection").count();
      const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
      if (steps.direction) {
        for (const index of [sectionCount - 1, 0]) {
          const section = page.locator(".articleSection").nth(index);
          const sectionId = await section.getAttribute("id");
          await section.evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
          const ok = await waitFor(page, outlineWait, sectionId, 8000);
          timings[`direction:${index}`] = ok;
        }
      }
      if (steps.landscape && width === 1440) {
        from = Date.now();
        await page.setViewportSize({ width: 900, height: 320 });
        for (const index of [sectionCount - 1, Math.floor(sectionCount / 2), 0]) {
          const section = page.locator(".articleSection").nth(index);
          const sectionId = await section.getAttribute("id");
          await section.evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
          const ok = await waitFor(page, outlineWait, sectionId, 8000);
          timings[`landscape:${index}`] = ok;
        }
        await outline.focus(); await page.keyboard.press("Enter");
        await page.waitForFunction(() => document.querySelector(".readingOutlineTrigger")?.getAttribute("aria-expanded") === "true");
        await page.keyboard.press("Escape");
        await page.setViewportSize({ width, height });
        timings.landscape = Date.now() - from;
      }
      if (steps.disclosures) {
        from = Date.now();
        const analysis = page.locator(".articleAnalysis");
        if (await analysis.count()) {
          await analysis.locator("summary").focus();
          await page.keyboard.press("Enter");
          await page.keyboard.press("Enter");
        }
        const qualifications = page.locator("#article-verdict .articleQualifications");
        if (await qualifications.count()) {
          await qualifications.locator("summary").focus();
          await page.keyboard.press("Enter");
          await qualifications.locator("summary").focus();
          await page.keyboard.press("Enter");
        }
        timings.disclosures = Date.now() - from;
      }

      const before = await page.evaluate(layoutSnapshot);
      await page.evaluate(() => { window.__probe.recording = true; });
      from = Date.now();
      await page.locator(".articleSection").last().evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));
      const immediate = await page.evaluate(layoutSnapshot);
      await page.waitForTimeout(120);
      const early = await page.evaluate(layoutSnapshot);
      const ok = await waitFor(page, lastChildWait, null, 4000);
      const waited = Date.now() - from;
      await page.waitForTimeout(Math.max(0, 2500 - waited));
      const after = await page.evaluate(layoutSnapshot);
      const collected = await page.evaluate(() => ({ frames: window.__probe.frames, calls: window.__probe.calls, events: window.__probe.events.slice(-80) }));
      const diff = diffLayouts(before, after);
      const earlyDiff = diffLayouts(before, early);
      const lastCall = collected.calls[collected.calls.length - 1];
      const frameChanges = [];
      let previous = null;
      for (const frame of collected.frames) {
        if (!previous || previous.y !== frame.y || previous.sh !== frame.sh || previous.docTop !== frame.docTop || previous.current !== frame.current) frameChanges.push(frame);
        previous = frame;
      }
      const summary = {
        variant, run, width, height, ok, waited, timings, errors,
        call: lastCall, expectedY: Math.round((before.lastTop + before.y - (before.padding + before.margin)) * 100) / 100,
        immediate: { y: immediate.y, sh: immediate.sh, lastTop: immediate.lastTop, line: immediate.line, current: immediate.current, lastChildHref: immediate.lastChildHref, lastChildCurrent: immediate.lastChildCurrent },
        end: { y: after.y, sh: after.sh, lastTop: after.lastTop, current: after.current, lastChildCurrent: after.lastChildCurrent },
        frames: collected.frames.length, frameChanges: frameChanges.slice(0, 60),
        firstCurrentFrame: collected.frames.find(frame => frame.lastChildCurrent)?.t ?? null,
        diff, early: { y: early.y, sh: early.sh, lastTop: early.lastTop, current: early.current, lastChildCurrent: early.lastChildCurrent,
          dScrollHeight: earlyDiff.dScrollHeight, dLastTop: earlyDiff.dLastTop, changedCount: earlyDiff.changedCount, addedCount: earlyDiff.addedCount,
          firstShift: earlyDiff.firstShift, byHeight: earlyDiff.byHeight, added: earlyDiff.added, removed: earlyDiff.removed, fonts: earlyDiff.after.fonts, resources: earlyDiff.after.resources },
        diff, events: collected.events,
      };
      writeFileSync(`${outDir}/${id}.json`, JSON.stringify({ ...summary, allFrames: collected.frames, layoutBefore: before, layoutAfter: after }, null, 1));
      console.log(JSON.stringify({ variant, run, ok, waited, y: after.y, sh: after.sh, lastTop: after.lastTop, line: after.line, current: after.current,
        lastChild: after.lastChildHref, call: lastCall && { before: lastCall.before, after: lastCall.after, maxBefore: lastCall.maxBefore, maxAfter: lastCall.maxAfter },
        expectedY: summary.expectedY, dScrollHeight: diff.dScrollHeight, dLastTop: diff.dLastTop, changed: diff.changedCount, added: diff.addedCount, removed: diff.removedCount,
        early: summary.early, frames: collected.frames.length, errors: errors.length }));
    } catch (error) {
      console.log(JSON.stringify({ variant, run, error: error.message, timings, errors }));
    } finally {
      await context.close();
    }
  }
}
await browser.close();
