// PRISM-43849a52 — visual probe of the cover-reel nav edges on 273ead87.
// Usage: CHROME_BIN=/tmp/chromium node reel-visual-scratch.mjs <mode> <outDir> [w1,w2,...]
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3214";
const MODE = process.argv[2] || "preview";
const OUT = process.argv[3] || "/tmp/reel-out";
const widths = (process.argv[4] || "390,768,1280,1440").split(",").map(Number);
const HEIGHTS = { 390: 844, 768: 1024, 1280: 800, 1440: 900 };
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const results = [];

async function calm(page) {
  await page.mouse.move(2, 2);
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.waitForTimeout(350);
}

async function measure(page) {
  return page.evaluate(() => {
    const track = document.querySelector(".coverReelTrack");
    const next = document.querySelector('button[aria-label="Следующая обложка"]');
    const prev = document.querySelector('button[aria-label="Предыдущая обложка"]');
    const cards = track ? track.querySelectorAll("li").length : 0;
    return {
      cards,
      scrollWidth: track ? track.scrollWidth : 0,
      clientWidth: track ? track.clientWidth : 0,
      scrollLeft: track ? Math.round(track.scrollLeft) : 0,
      overflow: track ? track.scrollWidth - track.clientWidth : 0,
      nextDisabled: next ? next.disabled : null,
      prevDisabled: prev ? prev.disabled : null,
    };
  });
}

for (const w of widths) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: HEIGHTS[w] || 900 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector(".coverReelTrack", { timeout: 20000 });
  // wait until the card count is stable (hydration + async draft append)
  let last = -1;
  for (let i = 0; i < 20; i++) {
    const n = await page.evaluate(() => document.querySelectorAll(".coverReelTrack li").length);
    if (n === last && i >= 3) break;
    last = n;
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(600);

  const start = await measure(page);
  await calm(page);
  await page.screenshot({ path: `${OUT}/reel-${MODE}-${w}-start.png` });
  const section = await page.$("section.coverReel");
  if (section) await section.screenshot({ path: `${OUT}/reel-${MODE}-${w}-start-section.png` });
  for (const label of ["Предыдущая обложка", "Следующая обложка"]) {
    const b = await page.$(`button[aria-label="${label}"]`);
    const tag = label.startsWith("Пред") ? "prev" : "next";
    if (b) await b.screenshot({ path: `${OUT}/btn-${tag}-${MODE}-${w}-start.png` });
  }

  // real click on «Следующая обложка»
  let clickBlocked = false;
  try {
    await page.click('button[aria-label="Следующая обложка"]', { timeout: 3000, force: false });
  } catch (e) {
    clickBlocked = true;
  }
  await page.waitForTimeout(1800);
  const afterNext = await measure(page);
  await calm(page);
  await page.screenshot({ path: `${OUT}/reel-${MODE}-${w}-end.png` });
  if (section) await section.screenshot({ path: `${OUT}/reel-${MODE}-${w}-end-section.png` });
  for (const label of ["Предыдущая обложка", "Следующая обложка"]) {
    const b = await page.$(`button[aria-label="${label}"]`);
    const tag = label.startsWith("Пред") ? "prev" : "next";
    if (b) await b.screenshot({ path: `${OUT}/btn-${tag}-${MODE}-${w}-end.png` });
  }

  // real click on «Предыдущая обложка» — return trip
  let backBlocked = false;
  try {
    await page.click('button[aria-label="Предыдущая обложка"]', { timeout: 3000, force: false });
  } catch (e) {
    backBlocked = true;
  }
  await page.waitForTimeout(1800);
  const afterBack = await measure(page);
  await calm(page);
  await page.screenshot({ path: `${OUT}/reel-${MODE}-${w}-back.png` });
  for (const label of ["Предыдущая обложка", "Следующая обложка"]) {
    const b = await page.$(`button[aria-label="${label}"]`);
    const tag = label.startsWith("Пред") ? "prev" : "next";
    if (b) await b.screenshot({ path: `${OUT}/btn-${tag}-${MODE}-${w}-back.png` });
  }

  results.push({ width: w, start, clickBlocked, afterNext, backBlocked, afterBack });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/probe-${MODE}.json`, JSON.stringify({ mode: MODE, base: BASE, results }, null, 2));
console.log(JSON.stringify(results, null, 2));
