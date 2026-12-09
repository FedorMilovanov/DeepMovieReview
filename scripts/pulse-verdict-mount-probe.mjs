import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--no-zygote","--disable-gpu","--use-gl=swiftshader","--enable-unsafe-swiftshader"] });
for (const w of [390, 1440]) { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const page = await ctx.newPage();
  await page.route(/3y9t26c|verdict/, async r => { await new Promise(res => setTimeout(res, 1500)); r.continue(); }); // delay optics chunk so the swap happens in view
  await page.addInitScript(() => { window.__s = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__s.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), src: (e.sources || []).map(s => s.node?.className || s.node?.tagName || "?").slice(0, 2) }); }).observe({ type: "layout-shift", buffered: true }); });
  await page.goto("http://127.0.0.1:3411/films/the-truman-show?spoilers=full", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.querySelector('[aria-label="Адаптивная кинематографическая визуализация вердикта"]')?.scrollIntoView({ block: "center", behavior: "instant" }));
  const before = await page.evaluate(() => Math.round(document.querySelector('[aria-label="Адаптивная кинематографическая визуализация вердикта"]').getBoundingClientRect().height));
  await page.waitForTimeout(5000);
  console.log(w, JSON.stringify(await page.evaluate((before) => { const el = document.querySelector('[aria-label="Адаптивная кинематографическая визуализация вердикта"]'); return { shellHBefore: before, shellHAfter: Math.round(el.getBoundingClientRect().height), canvas: !!el.querySelector("canvas"), optics: el.dataset.optics ?? "mounted", shiftsAfterScroll: window.__s.filter(s => s.v > 0.001 && s.t > 500).slice(0, 4) }; }, before))); await ctx.close(); }
await browser.close();
