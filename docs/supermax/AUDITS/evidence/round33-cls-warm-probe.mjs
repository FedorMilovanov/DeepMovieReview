import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const url = "http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major#truman-article-bonds";
const browser = await pw.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox","--disable-dev-shm-usage"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => {
  window.__cls = 0; window.__entries = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      window.__cls += e.value;
      window.__entries.push({ v: +e.value.toFixed(4), t: Math.round(e.startTime),
        src: (e.sources||[]).map(s => s.node ? (s.node.tagName||"")+"."+(s.node.className||"").toString().slice(0,44) : "?") });
    }
  }).observe({ type: "layout-shift", buffered: true });
});
let hits = 0;
for (let i = 0; i < 14; i++) {
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(2800);
  const r = await page.evaluate(() => ({ cls: +window.__cls.toFixed(4), entries: window.__entries, fonts: document.fonts.status }));
  if (r.cls > 0.02) { hits++; console.log(`warm${i+1} CLS=${r.cls} fonts=${r.fonts}`, JSON.stringify(r.entries)); }
  else console.log(`warm${i+1} CLS=${r.cls}`);
  await page.close();
}
console.log("over-budget:", hits, "/ 14");
await browser.close();
