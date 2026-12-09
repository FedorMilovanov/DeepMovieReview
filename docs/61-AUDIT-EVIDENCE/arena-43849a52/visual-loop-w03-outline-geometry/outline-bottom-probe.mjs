// Follow-up: scroll-reach stability at the true bottom (W03 addendum).
import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE = process.argv[2] || "http://127.0.0.1:3214";
const OUT = process.argv[3] || "/tmp/w03-out";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const rows = [];
for (const level of ["none", "full"]) {
  for (const w of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/films/the-truman-show/article?spoilers=${level}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2600);
    // scroll in steps until the bottom is stable across two reads
    let prev = -1, stable = 0, iters = 0;
    let last = null;
    for (; iters < 12 && stable < 2; iters++) {
      await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
      await page.waitForTimeout(700);
      last = await page.evaluate(() => {
        const de = document.scrollingElement;
        const cur = document.querySelector('a[aria-current="location"]');
        return { scrollY: window.scrollY, scrollMax: de.scrollHeight - de.clientHeight, active: cur ? (cur.textContent || "").trim().slice(0, 28) : null };
      });
      if (last.scrollY === prev) stable++; else stable = 0;
      prev = last.scrollY;
    }
    await page.screenshot({ path: `${OUT}/outline-${level}-${w}-truebottom.png` });
    rows.push({ level, w, iters, ...last });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/outline-bottom-report.json`, JSON.stringify(rows, null, 2));
for (const r of rows) console.log("BOTTOM", r.level + "@" + r.w, "iters=" + r.iters, "scrollY=" + r.scrollY + "/" + r.scrollMax, "active=«" + r.active + "»");
