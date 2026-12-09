import { chromium } from "playwright-core";
import { gzipSync } from "node:zlib";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--no-zygote","--disable-gpu"] });
for (const route of ["/", "/films/the-truman-show", "/films/the-truman-show/article?spoilers=full"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } }); const page = await ctx.newPage(); const rows = [];
  page.on("response", async r => { const t = r.request().resourceType(); if (t === "script" || t === "stylesheet" || t === "font" || t === "document") { try { const b = await r.body(); rows.push({ t, url: r.url().replace(/^http:\/\/[^/]+/, ""), kb: +(b.length / 1024).toFixed(0), gz: +(gzipSync(b).length / 1024).toFixed(0) }); } catch {} } });
  await page.goto("http://127.0.0.1:3411" + route, { waitUntil: "networkidle" });
  const tot = (t) => rows.filter(r => r.t === t).reduce((a, r) => ({ kb: a.kb + r.kb, gz: a.gz + r.gz }), { kb: 0, gz: 0 });
  console.log(`== ${route}  script ${JSON.stringify(tot("script"))}  css ${JSON.stringify(tot("stylesheet"))}  font ${JSON.stringify(tot("font"))}  doc ${JSON.stringify(tot("document"))}`);
  for (const r of rows.filter(r => r.t === "script").sort((a, b) => b.kb - a.kb).slice(0, 8)) console.log(`   ${String(r.kb).padStart(5)} KB  gz ${String(r.gz).padStart(4)}  ${r.url.slice(0, 70)}`);
  await ctx.close();
}
await browser.close();
