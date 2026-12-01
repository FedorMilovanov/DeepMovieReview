import { chromium as pw } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
const url = "http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major#truman-article-bonds";
const browser = await pw.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox","--disable-dev-shm-usage"] });
for (const rate of [1, 4, 8]) {
  let hits = 0, max = 0;
  for (let i = 0; i < 4; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    await page.addInitScript(() => {
      window.__cls = 0; window.__e = [];
      new PerformanceObserver((l) => { for (const en of l.getEntries()) { if (en.hadRecentInput) continue;
        window.__cls += en.value;
        window.__e.push({ v:+en.value.toFixed(4), t:Math.round(en.startTime),
          s:(en.sources||[]).map(x=>x.node?(x.node.tagName||"")+"."+(x.node.className||"").toString().slice(0,36):"?") }); }
      }).observe({ type:"layout-shift", buffered:true });
    });
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    const r = await page.evaluate(() => {
      const slot = document.getElementById("reading-outline-slot");
      const head = document.querySelector(".siteHeader");
      return { cls:+window.__cls.toFixed(4), e:window.__e,
        slotDisplay: slot ? getComputedStyle(slot).display : "absent",
        slotChildren: slot ? slot.children.length : -1,
        headerH: head ? Math.round(head.getBoundingClientRect().height) : -1 };
    });
    max = Math.max(max, r.cls);
    if (r.cls > 0.02) { hits++; console.log(`rate${rate} run${i+1} CLS=${r.cls} headerH=${r.headerH} slot=${r.slotDisplay}/${r.slotChildren}`, JSON.stringify(r.e)); }
    else console.log(`rate${rate} run${i+1} CLS=${r.cls} headerH=${r.headerH} slot=${r.slotDisplay}/${r.slotChildren}`);
    await ctx.close();
  }
  console.log(`--- rate ${rate}: over-budget ${hits}/4, max ${max}`);
}
await browser.close();
