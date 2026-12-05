// W39 / РЕД.111 — sweep the spoiler axis. The empty separator must vanish at
// every level where the projection hides all sources, and the populated list
// must be untouched at every level where it does not.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w39"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3225";
const TAG = process.argv[3] || "base";
const LEVELS = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"];
const ROUTES = [["truman", "/films/the-truman-show"], ["fast", "/films/the-fast-and-the-furious"],
                ["pilot", "/films/pilot-film"], ["second", "/films/second-fixture"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path] of ROUTES) {
  for (const level of LEVELS) {
    const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}?spoilers=${level}`, { waitUntil: "load" });
    await page.waitForTimeout(1900);
    await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    await page.emulateMedia({ media: "print" });
    await page.addStyleTag({ content: "html { width: 680px !important; }" });
    await page.waitForTimeout(1400);
    await page.evaluate(() => { void document.body.offsetHeight; });
    await page.waitForTimeout(350);
    const r = await page.evaluate(({ route, level }) => {
      const ol = document.querySelector('ol[class*="filmSourceList"]');
      const sec = document.querySelector('section[class*="filmSourcesMethod"]');
      if (!sec) return { route, level, present: false };
      const sb = sec.getBoundingClientRect();
      if (!ol) return { route, level, present: true, listRendered: false,
                        sectionH: +sb.height.toFixed(2), sectionBottom: +sb.bottom.toFixed(2) };
      const cs = getComputedStyle(ol); const b = ol.getBoundingClientRect();
      return { route, level, present: true, listRendered: true, items: ol.children.length,
               h: +b.height.toFixed(2), w: +b.width.toFixed(2), y: +b.y.toFixed(2),
               borderTopWidth: cs.borderTopWidth, marginTop: cs.marginTop,
               sectionH: +sb.height.toFixed(2), sectionBottom: +sb.bottom.toFixed(2),
               danglingRule: ol.children.length === 0 && parseFloat(cs.borderTopWidth) > 0 };
    }, { route, level });
    rows.push(r);
    console.log(`${route.padEnd(8)} ${level.padEnd(7)} ${r.listRendered ? `items=${String(r.items).padStart(2)} h=${String(r.h).padStart(7)} rule=${r.borderTopWidth} DANGLING=${r.danglingRule}` : "list absent"}  sectionH=${r.sectionH}`);
    await page.close();
  }
}
writeFileSync(`${OUT}/levels-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const bad = rows.filter((r) => r.danglingRule);
console.log(`\nDANGLING RULES: ${bad.length} / ${rows.length} cases`);
await br.close();
