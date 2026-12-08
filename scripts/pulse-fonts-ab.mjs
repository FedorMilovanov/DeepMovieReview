// PULSE #168 harness (run from a built candidate checkout: playwright-core is resolved from its node_modules).
// Chromium: CHROME_BIN (default /tmp/chromium, @sparticuz/chromium 158 with LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts).
// PULSE #168 harness: CLS / LCP / font readiness / load timing per route × viewport × delay.
// Usage: BASE_URL=http://127.0.0.1:PORT LABEL=name node .pulse-fonts.mjs > out.json
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL;
const LABEL = process.env.LABEL ?? "unknown";
const ROUTES = (process.env.ROUTES ?? "/,/films/the-truman-show").split(",");
const VIEWPORTS = [390, 1440];
const DELAYS = [0, 300];
const RUNS = Number(process.env.RUNS ?? 3);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN ?? "/tmp/chromium",
  args: ["--no-sandbox", "--no-zygote", "--disable-gpu", "--disable-dev-shm-usage", "--font-render-hinting=none"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/al2023/lib", FONTCONFIG_PATH: "/tmp/fonts" },
});

const results = [];
for (const route of ROUTES) for (const width of VIEWPORTS) for (const delay of DELAYS) for (let run = 0; run < RUNS; run++) {
  const context = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  const fontRequests = [];
  await context.route(/\.woff2(\?|$)/, async (r) => {
    fontRequests.push({ url: new URL(r.request().url()).pathname, t: performance.now() });
    if (delay) await new Promise((res) => setTimeout(res, delay));
    await r.continue();
  });
  await page.addInitScript(() => {
    window.__cls = 0; window.__lcp = 0; window.__shifts = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4) }); } }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    document.fonts.ready.then(() => { window.__fontsReady = performance.now(); });
  });
  const t0 = performance.now();
  await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
  const loadMs = performance.now() - t0;
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fonts = performance.getEntriesByType("resource").filter((r) => /\.woff2/.test(r.name)).map((r) => ({ name: new URL(r.name).pathname.split("/").pop(), start: Math.round(r.startTime), end: Math.round(r.responseEnd), initiator: r.initiatorType, size: r.transferSize }));
    const preloads = [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => l.getAttribute("href"));
    return { cls: +window.__cls.toFixed(4), lcp: Math.round(window.__lcp), shifts: window.__shifts, fontsReady: Math.round(window.__fontsReady ?? -1), fontsStatus: document.fonts.status, loadEvent: Math.round(nav.loadEventEnd), domContentLoaded: Math.round(nav.domContentLoadedEventEnd), fonts, preloads, loadedFaces: [...document.fonts].filter((f) => f.status === "loaded").length };
  });
  results.push({ label: LABEL, route, width, delay, run, loadMs: Math.round(loadMs), ...m });
  await context.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
