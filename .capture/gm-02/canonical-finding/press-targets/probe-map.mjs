// РЕД.105 — the press map of one wrapped source link, before and after.
// usage: node w33-map.mjs PORT TAG
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("/tmp/w33/map", { recursive: true });
const [port, tag] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
await p.goto(`http://127.0.0.1:${port}/films/the-truman-show/making`, { waitUntil: "load" });
await p.waitForTimeout(2200);
const data = await p.evaluate(() => {
  const owns = (el, hit) => !!hit && (hit === el || el.contains(hit));
  // the fourth wrapped link: two lines, a short second line, a wide dead tail
  const wrapped = [];
  for (const el of document.querySelectorAll(".productionSourceEntry a")) {
    const range = document.createRange(); range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].filter((f) => f.width > 1).map((f) => Math.round(f.top)));
    if (tops.size > 1) wrapped.push(el);
  }
  const el = wrapped[3];
  el.scrollIntoView({ block: "center", behavior: "instant" });
  const r = el.getBoundingClientRect();
  const dead = [], live = [];
  for (let y = r.top + 1; y < r.bottom - 1; y += 2)
    for (let x = r.left + 1; x < r.right - 1; x += 2) {
      const pt = [Math.round(x), Math.round(y)];
      (owns(el, document.elementFromPoint(pt[0], pt[1])) ? live : dead).push(pt);
    }
  const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
  return { text: (el.textContent || "").replace(/\s+/g, " ").trim(),
    box: [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10),
    dead, live, centre: [cx, cy], centreDead: !owns(el, document.elementFromPoint(cx, cy)),
    scrollY: Math.round(scrollY) };
});
writeFileSync(`/tmp/w33/map/${tag}.json`, JSON.stringify(data, null, 1));
writeFileSync(`/tmp/w33/map/${tag}.png`, await p.screenshot());
console.log(tag, "dead", data.dead.length, "live", data.live.length, "centreDead", data.centreDead, data.text.slice(0, 50));
await b.close();
