import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--no-zygote","--disable-gpu"] });
for (const port of [3411, 3412]) for (const route of ["/films/the-truman-show", "/films/the-truman-show/article?spoilers=full"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } }); const page = await ctx.newPage(); let js = 0, jsN = 0, errors = 0; page.on("response", async r => { if (r.request().resourceType() === "script") { try { js += (await r.body()).length; jsN++; } catch {} } }); page.on("pageerror", () => errors++);
  const t0 = Date.now(); await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: "networkidle" }); const load = Date.now() - t0;
  const m = await page.evaluate(() => ({ domNodes: document.getElementsByTagName("*").length, lens: document.querySelectorAll("[class*=evidence], [data-evidence]").length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }));
  console.log(JSON.stringify({ port, route, jsKB: Math.round(js / 1024), scripts: jsN, networkidle_ms: load, ...m, errors })); await ctx.close();
}
await browser.close();
