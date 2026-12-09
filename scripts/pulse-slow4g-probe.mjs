import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3411";
const routes = ["/", "/films/the-truman-show", "/films/the-truman-show?spoilers=full"];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
for (const r of routes) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const t0 = Date.now();
    await page.goto(base + r, { waitUntil: "load" });
    const load = Date.now() - t0;
    await page.waitForLoadState("networkidle", { timeout: 120000 }).catch(() => {});
    const idle = Date.now() - t0;
    const m = await page.evaluate(() => {
      const n = performance.getEntriesByType("navigation")[0];
      const res = performance.getEntriesByType("resource");
      const js = res.filter(e => e.name.includes("/_next/static/chunks/"));
      return { fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1), dcl: Math.round(n.domContentLoadedEventEnd), jsKB: Math.round(js.reduce((a, e) => a + (e.transferSize || 0), 0) / 1024), jsLastEnd: Math.round(Math.max(0, ...js.map(e => e.responseEnd))), totalKB: Math.round(res.reduce((a, e) => a + (e.transferSize || 0), 0) / 1024) };
    });
    out.push({ load, idle, ...m });
    await ctx.close();
  }
  const med = k => out.map(o => o[k]).sort((a, b) => a - b)[1];
  console.log(`${r}\n  FCP ${med("fcp")} ms | DCL ${med("dcl")} ms | load ${med("load")} ms | last JS byte ${med("jsLastEnd")} ms | network idle ${med("idle")} ms | JS transfer ${med("jsKB")} KB | all resources ${med("totalKB")} KB`);
}
await browser.close();
