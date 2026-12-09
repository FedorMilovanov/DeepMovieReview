// PRISM-43849a52 — CLS / font-swap geometry probe (film page regression signal, PULSE 7537510262).
// Measures layout-shift entries WITH sources during font swap; screenshots mid-swap vs settled.
// Usage: CHROME_BIN=/tmp/chromium node cls-probe.mjs <baseUrl> <outDir>
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3214";
const OUT = process.argv[3] || "/tmp/cls-out";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const ROUTES = [
  ["home", "/"],
  ["film", "/films/the-truman-show"],
  ["reader", "/films/the-truman-show/article"],
];
const report = [];

for (const [name, path] of ROUTES) {
  for (const w of [390, 1440]) {
    for (let run = 1; run <= 2; run++) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        window.__cls = [];
        try {
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              if (e.hadRecentInput) continue;
              window.__cls.push({
                value: e.value,
                startTime: e.startTime,
                sources: (e.sources || []).map((s) => {
                  const n = s.node;
                  let desc = "?";
                  try {
                    desc = n.tagName + "." + (n.className && n.className.baseVal !== undefined ? n.className.baseVal : n.className || "").toString().split(" ").slice(0, 2).join(".") + " «" + (n.textContent || "").trim().slice(0, 24) + "»";
                    const r = n.getBoundingClientRect();
                    desc += ` [${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}]`;
                  } catch {}
                  return { desc, prev: s.previousRect ? [s.previousRect.y, s.previousRect.height] : null, cur: s.currentRect ? [s.currentRect.y, s.currentRect.height] : null };
                }),
              });
            }
          }).observe({ type: "layout-shift", buffered: true });
        } catch {}
      });
      await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${OUT}/cls-${name}-${w}-run${run}-midswap.png` });
      await page.evaluate(() => document.fonts.ready.then(() => { window.__fontsReadyAt = performance.now(); }));
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${OUT}/cls-${name}-${w}-run${run}-settled.png` });
      const data = await page.evaluate(() => ({
        cls: window.__cls.reduce((a, e) => a + e.value, 0),
        shifts: window.__cls,
        fontsReadyAt: window.__fontsReadyAt || null,
        fonts: Array.from(document.fonts).map(f => f.family + "/" + f.status).slice(0, 8),
        scrollHeight: document.scrollingElement.scrollHeight,
      }));
      report.push({ name, path, w, run, ...data });
      await ctx.close();
    }
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/cls-report.json`, JSON.stringify(report, null, 2));
for (const r of report) {
  console.log(`CLS ${r.name}@${r.w} run${r.run}: total=${r.cls.toFixed(5)} shifts=${r.shifts.length} fontsReady=${r.fontsReadyAt ? Math.round(r.fontsReadyAt) : "?"}ms`);
  for (const s of r.shifts.slice(0, 4)) console.log("   shift", s.value.toFixed(5), "@", Math.round(s.startTime), "ms:", s.sources.map(x => x.desc).join(" | ").slice(0, 160));
}
