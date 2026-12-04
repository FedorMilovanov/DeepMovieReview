// РЕД.105 — the band between the two text lines of a wrapped action link.
// usage: node w33-band.mjs PORT TAG [WIDTH]
// The band is taken from a Range over the link's own text, so it is the same
// rectangle on both sides of the change: padding moves client rects, not ink.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w33"; mkdirSync(OUT, { recursive: true });
const [port, tag, w] = process.argv.slice(2);
const width = Number(w || 390);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
const res = await page.goto(`http://127.0.0.1:${port}/films/the-truman-show/making`, { waitUntil: "load" });
await page.waitForTimeout(2200);
const rows = await page.evaluate(() => {
  const owns = (el, hit) => !!hit && (hit === el || el.contains(hit));
  const out = [];
  for (const el of document.querySelectorAll(".productionSourceEntry a")) {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const ink = [...range.getClientRects()].filter((f) => f.width > 1 && f.height > 1);
    const tops = [...new Set(ink.map((f) => Math.round(f.top)))].sort((a, b) => a - b);
    const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
    const row = {
      text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48),
      inkRows: tops.length, box: [Math.round(r.width), Math.round(r.height)],
      centreDead: !owns(el, document.elementFromPoint(cx, cy)),
      bandDead: null, bandSamples: 0, band: null,
    };
    if (tops.length > 1) {
      const firstBottom = Math.max(...ink.filter((f) => Math.round(f.top) === tops[0]).map((f) => f.bottom));
      const lastTop = Math.min(...ink.filter((f) => Math.round(f.top) === tops[tops.length - 1]).map((f) => f.top));
      row.band = [Math.round(firstBottom * 10) / 10, Math.round(lastTop * 10) / 10];
      let dead = 0, n = 0;
      for (let y = firstBottom + 0.5; y < lastTop; y += 1)
        for (let x = r.left + 1; x < r.right - 1; x += 4) {
          n++;
          if (!owns(el, document.elementFromPoint(Math.round(x), Math.round(y)))) dead++;
        }
      row.bandSamples = n;
      row.bandDead = n ? Math.round((dead / n) * 1000) / 10 : null;
    }
    out.push(row);
  }
  return out;
});
writeFileSync(`${OUT}/band-${tag}.json`, JSON.stringify({ status: res.status(), width, rows }, null, 1));
const wrapped = rows.filter((r) => r.inkRows > 1);
console.log(`status ${res.status()} width ${width} links ${rows.length} wrapped ${wrapped.length} centreDead ${rows.filter((r) => r.centreDead).length}`);
console.log("band dead %:", wrapped.map((r) => r.bandDead).join(", "));
console.log("band px:", wrapped.map((r) => r.band ? Math.round((r.band[1] - r.band[0]) * 10) / 10 : null).join(", "));
await browser.close();
