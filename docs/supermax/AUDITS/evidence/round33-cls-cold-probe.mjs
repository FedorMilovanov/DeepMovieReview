import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const url = "http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major#truman-article-bonds";
const browser = await pw.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox","--disable-dev-shm-usage"] });
let hits = 0;
for (let i = 0; i < 12; i++) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__cls = 0; window.__entries = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__cls += e.value;
        window.__entries.push({ v: +e.value.toFixed(4), t: Math.round(e.startTime),
          src: (e.sources||[]).map(s => s.node ? (s.node.tagName||"")+"."+(s.node.className||"").toString().slice(0,40) : "?") });
      }
    }).observe({ type: "layout-shift", buffered: true });
    window.__fontsAtLoad = null;
    document.addEventListener("DOMContentLoaded", () => { window.__fontsAtLoad = document.fonts.status; });
  });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  const r = await page.evaluate(() => ({ cls: +window.__cls.toFixed(4), entries: window.__entries,
    fontsAtLoad: window.__fontsAtLoad, fontsNow: document.fonts.status,
    loaded: [...document.fonts].filter(f=>f.status==="loaded").length, total: [...document.fonts].size }));
  if (r.cls > 0.02) { hits++; console.log(`run${i+1} CLS=${r.cls} fontsAtLoad=${r.fontsAtLoad} loaded=${r.loaded}/${r.total}`, JSON.stringify(r.entries)); }
  else console.log(`run${i+1} CLS=${r.cls} fontsAtLoad=${r.fontsAtLoad} loaded=${r.loaded}/${r.total}`);
  await ctx.close();
}
console.log("over-budget hits:", hits, "/ 12");
await browser.close();
