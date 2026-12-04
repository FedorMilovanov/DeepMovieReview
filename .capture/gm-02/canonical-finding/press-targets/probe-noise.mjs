// РЕД.105 — the intermittent six pixels in the site header: what are they?
// usage: node w33-noise.mjs PORT_A PORT_B REPEATS
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("/tmp/w33/noise", { recursive: true });
const [pa, pb, n] = process.argv.slice(2);
const repeats = Number(n || 4);
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (let i = 0; i < repeats; i++) {
  for (const [side, port] of [["a", pa], ["b", pb]]) {
    const ctx = await b.newContext({ viewport: { width: 768, height: 900 }, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    await p.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: "load" });
    await p.waitForTimeout(2200);
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForTimeout(300);
    writeFileSync(`/tmp/w33/noise/${i}-${side}.png`, await p.screenshot());
    const state = await p.evaluate(() => {
      const el = document.elementFromPoint(680, 30);
      const nav = document.querySelector(".siteNav");
      return { at: el ? el.tagName.toLowerCase() + "." + String(el.className).slice(0, 30) : null,
        navBox: nav ? JSON.stringify(nav.getBoundingClientRect()) : null,
        active: document.activeElement ? document.activeElement.tagName : null,
        scrollY };
    });
    rows.push({ i, side, ...state });
    await ctx.close();
  }
}
writeFileSync("/tmp/w33/noise/state.json", JSON.stringify(rows, null, 1));
console.log(JSON.stringify(rows.slice(0, 4), null, 1));
await b.close();
