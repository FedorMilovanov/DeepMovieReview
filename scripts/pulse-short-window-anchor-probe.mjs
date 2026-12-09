// PULSE: for every visible anchor target in the article, scrollIntoView() and measure its gap to the sticky header's bottom.
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3411";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [w, h] of [[1280, 420], [1024, 400], [390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800 });
  const page = await ctx.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "load" });
  const ids = await page.evaluate(() => [...document.querySelectorAll(".articleSection[id], .articleSection [id]")].filter(e => e.getBoundingClientRect().height > 0 && !e.closest("details:not([open])")).map(e => e.id));
  let behind = 0, tight = 0; const sample = {};
  for (const id of ids) {
    const r = await page.evaluate((id) => { document.getElementById(id).scrollIntoView({ behavior: "instant", block: "start" }); const t = document.getElementById(id).getBoundingClientRect().top; const hb = document.querySelector("header.siteHeader").getBoundingClientRect().bottom; return Math.round(t - hb); }, id);
    if (r < 0) behind++; if (r < 12) tight++; if (id === "truman-article-method" || id === "spoiler-title") sample[id] = r;
  }
  console.log(`${w}×${h}: targets ${ids.length}, behind header ${behind}, gap<12px ${tight}, sample ${JSON.stringify(sample)}`);
  await ctx.close();
}
await browser.close();
