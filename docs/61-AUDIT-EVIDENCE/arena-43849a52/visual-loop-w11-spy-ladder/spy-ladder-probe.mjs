// VISUAL LOOP W11 — scrollspy tracking at middle spoiler levels (minor/major) + none/full controls.
// Geometry follows the verified SECTION-namespace (W10: anchors -> <section> wrappers). Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3222";
const OUT = process.argv[3] || "/tmp/w11-out";
const LEVELS = ["none", "minor", "major", "full"];

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const probeState = () => {
  const de = document.scrollingElement;
  const cur = document.querySelector('a[aria-current="location"]');
  const curHref = cur ? (cur.getAttribute("href") || "") : null;
  const curId = curHref ? curHref.slice(1) : null;
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const line = Math.min(window.innerHeight - 1, Math.max(window.innerHeight * 0.28, padding + 1));
  // geometry-active = last SECTION whose top crossed the reading line (section namespace per W10)
  const sections = Array.from(document.querySelectorAll("section[id^='truman-article-'], section[id^='article-']"));
  let activeId = null;
  for (const s of sections) {
    if (s.getBoundingClientRect().top <= line) activeId = s.id;
  }
  return {
    scrollY: Math.round(scrollY), scrollMax: de.scrollHeight - de.clientHeight,
    ariaCurrentHref: curHref, ariaCurrentText: cur ? (cur.textContent || "").trim().slice(0, 28) : null,
    geometryActiveSection: activeId,
    match: activeId === curId,
    readingLine: Math.round(line),
    sectionCount: sections.length,
  };
};

for (const level of LEVELS) {
  for (const w of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/films/the-truman-show?spoilers=${level}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2500);
    const milestones = [];
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      await page.evaluate((f) => {
        const de = document.scrollingElement;
        window.scrollTo(0, Math.round((de.scrollHeight - de.clientHeight) * f));
      }, frac);
      await page.waitForTimeout(650);
      if (frac === 1) {
        // settle to true bottom (lazy growth — W03 lesson)
        let prev = -1, stable = 0;
        for (let k = 0; k < 8 && stable < 2; k++) {
          await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
          await page.waitForTimeout(450);
          const y = await page.evaluate(() => window.scrollY);
          if (y === prev) stable++; else stable = 0;
          prev = y;
        }
      }
      const s = await page.evaluate(probeState);
      milestones.push({ frac, ...s });
    }
    runs.push({ level, w, milestones });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/spy-ladder-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  for (const m of r.milestones) {
    console.log(`SPY ${r.level}@${r.w}@${Math.round(m.frac * 100)}%: scrollY=${m.scrollY}/${m.scrollMax} cur=${JSON.stringify(m.ariaCurrentText)} geom=${m.geometryActiveSection} match=${m.match} sections=${m.sectionCount}`);
  }
}
