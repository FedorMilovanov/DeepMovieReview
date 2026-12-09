import { chromium } from "playwright-core";
const base = process.env.BASE_URL; const label = process.env.LABEL || "x";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--no-zygote","--disable-gpu","--disable-dev-shm-usage"] });
const routes = (process.env.ROUTES || "/films/the-truman-show/session,/films/the-truman-show/session?spoilers=minor,/films/the-truman-show/session/truman-session-02,/films/the-truman-show/dive").split(",");
const out = [];
for (const route of routes) for (const width of (process.env.WIDTHS||"390,1440").split(",").map(Number)) for (let run = 0; run < 3; run++) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  if (process.env.BLOCK_FONTS) await page.route(/\.woff2?(\?|$)/, r => r.abort());
  await page.addInitScript(() => {
    window.__shifts = [];
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ t: Math.round(e.startTime), v: e.value, src: (e.sources||[]).map(s => { const n = s.node; if (!n) return "NULLNODE|" + JSON.stringify([Math.round(s.previousRect.x),Math.round(s.previousRect.y),Math.round(s.previousRect.width),Math.round(s.previousRect.height)]) + "→" + JSON.stringify([Math.round(s.currentRect.x),Math.round(s.currentRect.y),Math.round(s.currentRect.width),Math.round(s.currentRect.height)]); const el = n.nodeType === 3 ? n.parentElement : n; return (el.tagName + (el.className && typeof el.className === "string" ? "." + el.className.split(" ").slice(0,2).join(".") : "") + "|" + Math.round(s.previousRect.y) + "→" + Math.round(s.currentRect.y) + "|h" + Math.round(s.previousRect.height) + "→" + Math.round(s.currentRect.height)); }) }); }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(base + route, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ cls: window.__shifts.reduce((a, s) => a + s.v, 0), shifts: window.__shifts.filter(s => s.v > 0.0005) }));
  out.push({ label, route, width, run, cls: +r.cls.toFixed(4), shifts: r.shifts.map(s => ({ t: s.t, v: +s.v.toFixed(4), src: s.src.slice(0,4) })) });
  await ctx.close();
}
await browser.close(); console.log(JSON.stringify(out, null, 1));
