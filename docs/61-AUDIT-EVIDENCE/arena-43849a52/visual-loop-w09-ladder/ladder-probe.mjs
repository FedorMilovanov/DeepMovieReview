// VISUAL LOOP W09 — spoiler-level ladder on the film page: absent/none/minor/major/full × 320/390/1440.
// Signature = h2/h3 counts + outline links + hidden markers + geometry. Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3220";
const OUT = process.argv[3] || "/tmp/w09-out";
const LEVELS = ["absent", "none", "minor", "major", "full"];
const WIDTHS = [320, 390, 1440];

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

for (const level of LEVELS) {
  for (const w of WIDTHS) {
    const q = level === "absent" ? "" : `?spoilers=${level}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/films/the-truman-show${q}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2500);
    const m = await page.evaluate(() => {
      const de = document.scrollingElement;
      const h = (tag) => document.querySelectorAll(tag).length;
      const outlineLinks = Array.from(document.querySelectorAll('nav a[href*="#"], .readingOutline a, a[href^="#"]')).map((a) => ({
        text: (a.textContent || "").trim().slice(0, 24),
        current: a.getAttribute("aria-current"),
        cls: (a.className || "").toString().slice(0, 24),
      })).slice(0, 30);
      let hidden = 0, ariaHidden = 0;
      for (const el of document.querySelectorAll("article *, main *")) {
        if (el.closest("[hidden]")) hidden++;
        if (el.getAttribute("aria-hidden") === "true") ariaHidden++;
      }
      return {
        url: location.pathname + location.search,
        title: document.title.slice(0, 60),
        h1: (document.querySelector("h1") || {}).textContent || "",
        h2: h("h2"), h3: h("h3"),
        overflowX: de.scrollWidth - de.clientWidth,
        scrollH: de.scrollHeight,
        outlineLinks, hidden, ariaHidden,
        fullLink: !!document.querySelector(".readingOutlineFull"),
      };
    });
    if (w === 390 || (level === "absent" || level === "major")) {
      await page.screenshot({ path: `${OUT}/ladder-${level}-${w}.png`, fullPage: false });
    }
    runs.push({ level, w, ...m });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/ladder-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  console.log(`LADDER ${r.level}@${r.w}: h2=${r.h2} h3=${r.h3} ovfX=${r.overflowX} scrollH=${r.scrollH} outlineLinks=${r.outlineLinks.length} fullLink=${r.fullLink} hidden=${r.hidden} ariaHidden=${r.ariaHidden} h1=${JSON.stringify(r.h1.trim().slice(0, 28))}`);
}
