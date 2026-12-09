import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const run = async (w, h, from, sel, label) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800 });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3411" + from, { waitUntil: "networkidle" });
  await page.evaluate(() => scrollTo(0, 0));
  const before = await page.evaluate(() => scrollY);
  const href = await page.evaluate((sel) => { const a = document.querySelector(sel); a.click(); return a.getAttribute("href"); }, sel);
  await page.waitForFunction((hr) => location.pathname === hr.split("?")[0], href, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => ({ url: location.pathname, y: Math.round(scrollY), max: document.documentElement.scrollHeight - innerHeight }));
  console.log(`${w} ${label}: before=${before} -> ${r.url} scrollY=${r.y}/${r.max}`);
  await ctx.close();
};
for (const [w, h] of [[390, 844], [1440, 900]]) {
  await run(w, h, "/films", 'a[href="/films/the-truman-show"]', "/films -> film");
  await run(w, h, "/films/the-truman-show", 'a.brand, header a[href="/"]', "film -> brand -> /");
}
await browser.close();
