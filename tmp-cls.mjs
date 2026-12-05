import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3212";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const delayMs of [0, 300]) for (const [w, h] of [[390, 844], [1440, 900]]) {
  const values = [];
  for (let i = 0; i < 3; i += 1) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    if (delayMs) await context.route("**/*.woff2", async route => { await new Promise(r => setTimeout(r, delayMs)); await route.continue(); });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
    values.push(Number((await page.evaluate(() => window.__cls)).toFixed(4)));
    await context.close();
  }
  console.log(JSON.stringify({ delayMs, width: w, cls: values, worst: Math.max(...values) }));
}
await browser.close();
