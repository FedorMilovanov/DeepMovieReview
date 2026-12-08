// Reading-measure collapse: the minimal trigger.
//
// `max-width: 72ch` on `.articleBody` settles at 564.48px (72 x half the font size) instead of 720px
// (72 x Inter's zero width) when a probe forces a layout while it holds the web fonts and then releases
// them. This is the smallest reproduction: no instrumentation script and no sampling loop, only the
// difference between MODE=snapshot (two `scrollY` reads while the fonts are held, with the sentinel
// mutation between them) and MODE=none.
//
//   CHROME_BIN=/path/to/chromium BASE=http://127.0.0.1:3212 \
//     node docs/115-AUDIT-EVIDENCE/reading-measure-trigger.mjs
//
// env: MODE=snapshot|none (default snapshot); DELAY=ms (0 holds the fonts until the landing hold has
// mounted; >0 delays every .woff2 by that many ms); ROUNDS (default 60); BASE; WIDTH (1280); HEIGHT (900).
// Calibrated for 1280x900, where the measure is 720px and the landing line is 194px.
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
// Exit 0 means the mode behaved as measured: MODE=snapshot with MEASURE=ch or MEASURE=ch-tag collapsed
// at least one round and left the target on its line in every round; MODE=none, MEASURE=px and
// MEASURE=em collapsed no round and left the target on its line. Exit 1 means the opposite, including
// a round that ended off the line.
import { chromium } from "playwright-core";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const base = process.env.BASE ?? "http://127.0.0.1:3212";
const mode = process.env.MODE ?? "snapshot";
const rounds = Number(process.env.ROUNDS ?? 60);
const delay = Number(process.env.DELAY ?? 0);
const measure = process.env.MEASURE ?? "ch";
const width = Number(process.env.WIDTH ?? 1280);
const height = Number(process.env.HEIGHT ?? 900);
const url = `${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (let round = 1; round <= rounds; round++) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  if (delay > 0) await context.route("**/*.woff2", async route => { await sleep(delay); try { await route.continue(); } catch {} });
  else await context.route("**/*.woff2", async route => { await gate; try { await route.continue(); } catch {} });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "commit" });
  await page.waitForSelector("#truman-article-camera-film", { state: "attached" });
  if (delay > 0) await page.waitForFunction(() => document.documentElement.style.scrollBehavior === "auto", null, { timeout: 15000 });
  else await page.waitForFunction(() => document.fonts.status === "loading" && document.documentElement.style.scrollBehavior === "auto", null, { timeout: 15000 });
  const pendingAtHold = await page.evaluate(() => document.fonts.status);
  if (pendingAtHold !== "loading") {
    await context.close();
    continue;
  }
  if (measure === "px") await page.addStyleTag({ content: ".articleShell .articleBody,.articleShell .articleSectionHead{max-width:720px!important}" });
  if (measure === "ch-tag") await page.addStyleTag({ content: ".articleShell .articleBody,.articleShell .articleSectionHead{max-width:72ch!important}" });
  if (measure === "em") await page.addStyleTag({ content: ".articleShell .articleBody,.articleShell .articleSectionHead{max-width:calc(72 * 0.6377551em)!important}" });
  if (mode === "snapshot") {
    await page.evaluate(() => ({ y: scrollY, behavior: document.documentElement.style.scrollBehavior, fonts: document.fonts.status }));
    await page.evaluate(() => { const e = document.createElement("div"); e.id = "sextant-before-font-release"; document.querySelector("main").append(e); e.remove(); });
    await sleep(100);
    await page.evaluate(() => ({ y: scrollY, behavior: document.documentElement.style.scrollBehavior, fonts: document.fonts.status }));
  }
  release();
  await page.waitForLoadState("load");
  await page.evaluate(() => document.fonts.ready);
  await sleep(3500);
  rows.push(await page.evaluate(() => {
    const target = document.getElementById("truman-article-camera-film");
    const body = document.getElementById("truman-article-method-1").closest(".articleBody");
    const top = target.getBoundingClientRect().top;
    const line = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0);
    return { bodyMax: getComputedStyle(body).maxWidth, top: Math.round(top * 10) / 10, line: Math.round(line * 10) / 10, offset: Math.round(top + scrollY), scrollY: Math.round(scrollY) };
  }));
  await context.close();
}
await browser.close();

const byMeasure = {};
for (const [index, row] of rows.entries()) (byMeasure[row.bodyMax] ??= []).push(index + 1);
const list = ([measure, list_]) => `${measure} x${list_.length} (rounds ${list_.slice(0, 15).join(",")}${list_.length > 15 ? ",…" : ""})`;
console.log(`${mode}${delay ? ` delay:${delay}` : " held"}${measure === "ch" ? "" : ` measure:${measure}`}: ${rows.length} rounds; body max-width ${Object.entries(byMeasure).map(list).join("; ")}`);
for (const row of rows.filter(row => row.bodyMax !== "720px")) console.log(`    bodyMax ${row.bodyMax} top ${row.top} (line ${row.line}) offset ${row.offset} scrollY ${row.scrollY}`);
const offLine = rows.filter(row => Math.abs(row.top - row.line) > 2).length;
console.log(`    target off its line (|top - line| > 2): ${offLine} of ${rows.length}`);
const collapsed = rows.filter(row => Math.abs(parseFloat(row.bodyMax) - 720) > 1).length;
const asMeasured = mode === "snapshot" && measure !== "px" && measure !== "em" ? collapsed > 0 && offLine === 0 : collapsed === 0 && offLine === 0;
if (!asMeasured) process.exitCode = 1;
