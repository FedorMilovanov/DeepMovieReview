// PRISM-43849a52 — VISUAL LOOP W01: baseline screenshots + release-defect metrics.
// Usage: CHROME_BIN=/tmp/chromium node visual-loop-probe.mjs <baseUrl> <outDir> <mode:full|ref> [widths]
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3214";
const OUT = process.argv[3] || "/tmp/vl-out";
const MODE = process.argv[4] || "full";
const widths = (process.argv[5] || (MODE === "full" ? "320,390,768,1440" : "390,1440")).split(",").map(Number);
const HEIGHTS = { 320: 720, 390: 844, 768: 1024, 1440: 900 };
const ROUTES = (process.env.VL_ROUTES || "home=/,films=/films,film=/films/the-truman-show,reader=/films/the-truman-show/article,study=/films/the-truman-show/study,making=/films/the-truman-show/making,methodology=/methodology")
  .split(",").map(kv => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1)]; });
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const results = [];

function metricsScript() {
  return () => {
    const de = document.scrollingElement || document.documentElement;
    const cs = (el) => getComputedStyle(el);
    const typo = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = cs(el);
      return { text: (el.textContent || "").trim().slice(0, 40), fontSize: s.fontSize, lineHeight: s.lineHeight, fontFamily: s.fontFamily.split(",")[0], letterSpacing: s.letterSpacing, textTransform: s.textTransform };
    };
    const clipped = [];
    for (const el of document.querySelectorAll("h1,h2,h3,p,a,button,small,strong,li")) {
      const s = cs(el);
      if ((s.overflow === "hidden" || s.overflowX === "hidden" || s.overflow === "clip") &&
          el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
        clipped.push({ tag: el.tagName, text: (el.textContent || "").trim().slice(0, 30), sw: el.scrollWidth, cw: el.clientWidth });
      }
    }
    const broken = [];
    for (const img of document.images) {
      if (img.complete && img.naturalWidth === 0 && img.currentSrc) broken.push(img.currentSrc.slice(-60));
    }
    const body = cs(document.body);
    return {
      status: 200,
      docOverflowX: de.scrollWidth - de.clientWidth,
      title: document.title.slice(0, 60),
      h1: typo("h1"), h2: typo("h2"), p: typo("p"),
      bodyBg: body.backgroundColor, bodyColor: body.color, bodyFont: body.fontFamily.split(",")[0],
      clipped: clipped.slice(0, 8), brokenImgs: broken.slice(0, 8),
      scrollHeight: de.scrollHeight,
    };
  };
}

for (const [name, path] of ROUTES) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHTS[w] || 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    let status = 0;
    try {
      const resp = await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 30000 });
      status = resp ? resp.status() : 0;
      await page.waitForTimeout(2600);
      const m = await page.evaluate(metricsScript());
      m.status = status;
      await page.screenshot({ path: `${OUT}/${name}-${w}-top.png` });
      if (MODE === "full") {
        await page.evaluate(() => window.scrollTo(0, Math.round(document.scrollingElement.scrollHeight * 0.45)));
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${OUT}/${name}-${w}-mid.png` });
        await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${OUT}/${name}-${w}-bottom.png` });
      }
      results.push({ route: name, path, width: w, ...m });
    } catch (e) {
      results.push({ route: name, path, width: w, status, error: String(e).slice(0, 120) });
    }
    await ctx.close();
  }
}

if (MODE === "full") {
  // focus walk + mobile nav state on home
  for (const w of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHTS[w] }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2200);
    const focusTrail = [];
    for (let i = 1; i <= 5; i++) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(250);
      focusTrail.push(await page.evaluate(() => {
        const el = document.activeElement;
        return el ? { tag: el.tagName, label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30) } : null;
      }));
      if (i === 2 || i === 4) await page.screenshot({ path: `${OUT}/focus-${w}-tab${i}.png` });
    }
    results.push({ route: "focus-walk", width: w, focusTrail });
    if (w === 390) {
      try {
        await page.click('button:has-text("МЕНЮ")', { timeout: 3000 });
        await page.waitForTimeout(600);
        await page.screenshot({ path: `${OUT}/nav-390-open.png` });
        await page.keyboard.press("Escape");
        await page.waitForTimeout(400);
      } catch (e) {
        results.push({ route: "nav-open", width: w, error: String(e).slice(0, 100) });
      }
    }
    await ctx.close();
  }
}

await browser.close();
fs.writeFileSync(`${OUT}/metrics-${MODE}.json`, JSON.stringify({ base: BASE, mode: MODE, results }, null, 2));
const bad = results.filter(r => r.error || (r.docOverflowX !== undefined && r.docOverflowX > 0) || (r.clipped && r.clipped.length) || (r.brokenImgs && r.brokenImgs.length));
console.log("rows:", results.length, "flagged:", bad.length);
for (const r of bad) console.log("FLAG", r.route, r.width, JSON.stringify(r.error ? { error: r.error, status: r.status } : { ovf: r.docOverflowX, clipped: r.clipped, broken: r.brokenImgs }));
