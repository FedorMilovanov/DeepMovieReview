// Reading-measure collapse: the minimal trigger, and what the product does on its own.
//
// `max-width: 72ch` on `.articleBody` settles at 564.48px (72 x half the font size) instead of 720px
// (72 x Inter's zero width) when a forced style/layout read resolves `ch` while the web fonts are
// pending. This is the smallest reproduction: no instrumentation script and no sampling loop, only the
// difference between MODE=snapshot (two `scrollY` reads while the fonts are held, with the sentinel
// mutation between them) and MODE=none.
//
//   CHROME_BIN=/path/to/chromium BASE=http://127.0.0.1:3212 \
//     node docs/115-AUDIT-EVIDENCE/reading-measure-trigger.mjs
//
// env: MODE=snapshot|none|pending|pending-snapshot|blind (default snapshot); DELAY=ms (0 holds the
// fonts until the landing hold has mounted; >0 delays every .woff2 by that many ms); PENDING_MS
// (default 4000; 6000 for blind); ROUNDS (default 60); BASE; WIDTH (1280); HEIGHT (900).
// Calibrated for 1280x900, where the measure is 720px and the landing line is 194px.
//
// MODE=pending keeps the fonts pending for PENDING_MS after the hold has mounted, with no read and no
// mutation of its own: it asks whether the product's own reads trigger the collapse while the fonts
// are pending. MODE=pending-snapshot adds the two reads after that wait — the control that the late
// window is still susceptible. MODE=blind removes the probe from the page altogether: after
// `goto(commit)` it waits PENDING_MS and releases, with no selector wait, no evaluation and no style
// tag before the release. With MEASURE=px or MEASURE=em the blind mode adds its tag through an init
// script instead, before any page script, so the page loads with that unit from the start and the
// probe does nothing else in it. The wait is on a timer, not on the `settled` signal, because the
// anchor does not start its loop, and never publishes `settled`, until `document.fonts.ready`
// resolves (`src/components/reader-initial-anchor.tsx`: `document.fonts.ready.then(start, start)`).
//
// MEASURE=px is a control for the unit, not a product change: after the hold has mounted and before the
// reads, the probe adds one style tag that pins the same two selectors to `max-width: 720px`. The
// product CSS is untouched; nothing is written to the page beyond that tag. MEASURE=ch-tag is the
// control for the injection itself: the same tag with `max-width: 72ch`, so only the unit differs
// from MEASURE=px. MEASURE=em keeps the scaling `ch` has — `calc(72 * 0.6377551em)`, the ratio of
// Inter's zero (10px) to the body size (15.68px) measured at 1280 — and is the closer candidate for
// a fix, because a fixed px or rem width does not follow the fluid body type.
//
// A round counts as collapsed when the body's computed max-width is more than 1px away from 720px.
//
// Exit 0 means the mode behaved as measured: MODE=snapshot and MODE=pending-snapshot with MEASURE=ch
// or MEASURE=ch-tag collapsed at least one round and left the target on its line in every round;
// MODE=none, MODE=pending, MODE=blind, MEASURE=px and MEASURE=em collapsed no round and left the
// target on its line. Exit 1 means the opposite, including a round that ended off the line. The
// pending and blind modes carry the null hypothesis — that the product never collapses the measure on
// its own — and their exit code is the result: 1 means it does.
import { chromium } from "playwright-core";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const base = process.env.BASE ?? "http://127.0.0.1:3212";
const mode = process.env.MODE ?? "snapshot";
const rounds = Number(process.env.ROUNDS ?? 60);
const delay = Number(process.env.DELAY ?? 0);
const measure = process.env.MEASURE ?? "ch";
const pendingMs = Number(process.env.PENDING_MS ?? (mode === "blind" ? 6000 : 4000));
const width = Number(process.env.WIDTH ?? 1280);
const height = Number(process.env.HEIGHT ?? 900);
const url = `${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`;
const tags = {
  px: ".articleShell .articleBody,.articleShell .articleSectionHead{max-width:720px!important}",
  "ch-tag": ".articleShell .articleBody,.articleShell .articleSectionHead{max-width:72ch!important}",
  em: ".articleShell .articleBody,.articleShell .articleSectionHead{max-width:calc(72 * 0.6377551em)!important}",
};
if (measure !== "ch" && tags[measure] === undefined) throw new Error(`unknown MEASURE ${measure}`);

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (let round = 1; round <= rounds; round++) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
  let release;
  let held = 0;
  const gate = new Promise(resolve => { release = resolve; });
  if (delay > 0) await context.route("**/*.woff2", async route => { held++; await sleep(delay); try { await route.continue(); } catch {} });
  else await context.route("**/*.woff2", async route => { held++; await gate; try { await route.continue(); } catch {} });
  if (mode === "blind" && tags[measure]) await context.addInitScript(css => {
    const add = () => { const style = document.createElement("style"); style.textContent = css; document.documentElement.append(style); };
    if (document.documentElement) add();
    else new MutationObserver((_, observer) => { if (document.documentElement) { observer.disconnect(); add(); } }).observe(document, { childList: true });
  }, tags[measure]);
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "commit" });
  if (mode === "blind") {
    await sleep(pendingMs);
  } else {
    await page.waitForSelector("#truman-article-camera-film", { state: "attached" });
    if (delay > 0) await page.waitForFunction(() => document.documentElement.style.scrollBehavior === "auto", null, { timeout: 15000 });
    else await page.waitForFunction(() => document.fonts.status === "loading" && document.documentElement.style.scrollBehavior === "auto", null, { timeout: 15000 });
    const pendingAtHold = await page.evaluate(() => document.fonts.status);
    if (pendingAtHold !== "loading") {
      await context.close();
      continue;
    }
    if (mode === "pending" || mode === "pending-snapshot") await sleep(pendingMs);
    if (tags[measure]) await page.addStyleTag({ content: tags[measure] });
    if (mode === "snapshot" || mode === "pending-snapshot") {
      await page.evaluate(() => ({ y: scrollY, behavior: document.documentElement.style.scrollBehavior, fonts: document.fonts.status }));
      await page.evaluate(() => { const e = document.createElement("div"); e.id = "sextant-before-font-release"; document.querySelector("main").append(e); e.remove(); });
      await sleep(100);
      await page.evaluate(() => ({ y: scrollY, behavior: document.documentElement.style.scrollBehavior, fonts: document.fonts.status }));
    }
  }
  const heldAtRelease = held;
  release();
  if (heldAtRelease === 0) {
    await context.close();
    continue;
  }
  await page.waitForLoadState("load");
  await page.evaluate(() => document.fonts.ready);
  await sleep(3500);
  const row = await page.evaluate(() => {
    const target = document.getElementById("truman-article-camera-film");
    const body = document.getElementById("truman-article-method-1").closest(".articleBody");
    const top = target.getBoundingClientRect().top;
    const line = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0);
    return { bodyMax: getComputedStyle(body).maxWidth, top: Math.round(top * 10) / 10, line: Math.round(line * 10) / 10, offset: Math.round(top + scrollY), scrollY: Math.round(scrollY), reason: document.documentElement.dataset.readerAnchorReason ?? null };
  });
  rows.push({ ...row, held: heldAtRelease });
  await context.close();
}
await browser.close();

const byMeasure = {};
for (const [index, row] of rows.entries()) (byMeasure[row.bodyMax] ??= []).push(index + 1);
const list = ([value, rounds_]) => `${value} x${rounds_.length} (rounds ${rounds_.slice(0, 15).join(",")}${rounds_.length > 15 ? ",…" : ""})`;
console.log(`${mode}${delay ? ` delay:${delay}` : " held"}${measure === "ch" ? "" : ` measure:${measure}`}: ${rows.length} rounds; body max-width ${Object.entries(byMeasure).map(list).join("; ")}`);
for (const row of rows.filter(row => Math.abs(parseFloat(row.bodyMax) - 720) > 1)) console.log(`    bodyMax ${row.bodyMax} top ${row.top} (line ${row.line}) offset ${row.offset} scrollY ${row.scrollY}`);
const offLine = rows.filter(row => Math.abs(row.top - row.line) > 2).length;
console.log(`    target off its line (|top - line| > 2): ${offLine} of ${rows.length}`);
for (const row of rows.filter(row => Math.abs(row.top - row.line) > 2).slice(0, 8)) console.log(`    off line: top ${row.top} (line ${row.line}) offset ${row.offset} scrollY ${row.scrollY} reason ${row.reason}`);
const reasons = {};
for (const row of rows) reasons[row.reason ?? "none"] = (reasons[row.reason ?? "none"] ?? 0) + 1;
console.log(`    anchor reason at the end: ${Object.entries(reasons).map(([key, count]) => `${key} x${count}`).join(", ")}`);
console.log(`    font requests held at release: ${Math.min(...rows.map(row => row.held))}-${Math.max(...rows.map(row => row.held))}`);
const collapsed = rows.filter(row => Math.abs(parseFloat(row.bodyMax) - 720) > 1).length;
const positive = mode.endsWith("snapshot") && measure !== "px" && measure !== "em";
const asMeasured = rows.length > 0 && (positive ? collapsed > 0 && offLine === 0 : collapsed === 0 && offLine === 0);
if (!asMeasured) process.exitCode = 1;
