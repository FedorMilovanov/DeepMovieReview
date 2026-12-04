// РЕД.105 — where exactly does the band still miss?
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const [port, tag] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${port}/films/the-truman-show/making`, { waitUntil: "load" });
await page.waitForTimeout(2200);
const rows = await page.evaluate(() => {
  const owns = (el, hit) => !!hit && (hit === el || el.contains(hit));
  const out = [];
  for (const el of document.querySelectorAll(".productionSourceEntry a")) {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) continue;
    const range = document.createRange(); range.selectNodeContents(el);
    const ink = [...range.getClientRects()].filter((f) => f.width > 1 && f.height > 1);
    const tops = [...new Set(ink.map((f) => Math.round(f.top)))].sort((a, b) => a - b);
    if (tops.length < 2) continue;
    const firstBottom = Math.max(...ink.filter((f) => Math.round(f.top) === tops[0]).map((f) => f.bottom));
    const lastTop = Math.min(...ink.filter((f) => Math.round(f.top) === tops[tops.length - 1]).map((f) => f.top));
    const misses = [];
    for (let y = firstBottom + 0.5; y < lastTop; y += 1)
      for (let x = r.left + 1; x < r.right - 1; x += 4) {
        const hit = document.elementFromPoint(Math.round(x), Math.round(y));
        if (!owns(el, hit)) misses.push([Math.round(x), Math.round(y), hit ? hit.tagName.toLowerCase() + "." + String(hit.className).slice(0, 24) : null]);
      }
    out.push({
      text: (el.textContent || "").trim().slice(0, 40),
      bbox: [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10),
      clientRects: [...el.getClientRects()].map((f) => [f.left, f.top, f.right, f.bottom].map((v) => Math.round(v * 10) / 10)),
      inkRects: ink.map((f) => [f.left, f.top, f.right, f.bottom].map((v) => Math.round(v * 10) / 10)),
      band: [firstBottom, lastTop].map((v) => Math.round(v * 10) / 10),
      misses: misses.slice(0, 8), missCount: misses.length,
    });
  }
  return out;
});
writeFileSync(`/tmp/w33/seam-${tag}.json`, JSON.stringify(rows, null, 1));
for (const r of rows.filter((x) => x.missCount).slice(0, 3)) console.log(JSON.stringify(r, null, 1));
await browser.close();
