// РЕД.106 probe: can a reader find the cited source from the printed sheet?
// usage: node w34-sources.mjs PORT TAG
// The PDF keeps link annotations, so a PDF reader can click. A printed sheet
// cannot: the destination has to be ink. This asks, for every external link the
// print DOM shows, whether its address appears as text on the paper.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w34"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"], ["home", "/"],
  ["films", "/films"], ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const [port, tag] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [name, path] of ROUTES) {
  const page = await browser.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  const res = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(400);
  writeFileSync(`${OUT}/pdf/${tag}-${name}.pdf`, await page.pdf({ format: "A4", printBackground: false }));
  const rows = await page.evaluate(() => {
    const vis = (el) => el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
    const chain = (el) => {
      const out = [];
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        out.push(n.tagName.toLowerCase() + (n.className ? "." + String(n.className).trim().split(/\s+/).slice(0, 2).join(".") : ""));
        if (out.length >= 4) break;
      }
      return out.join(" < ");
    };
    const out = [];
    for (const a of document.querySelectorAll('a[href^="http"]')) {
      if (!vis(a)) continue;
      const r = a.getBoundingClientRect();
      const s = getComputedStyle(a);
      const after = getComputedStyle(a, "::after");
      out.push({ href: a.getAttribute("href"), text: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 70),
        chain: chain(a), box: [Math.round(r.width), Math.round(r.height)],
        fontSize: s.fontSize, wordBreak: s.wordBreak, overflowWrap: s.overflowWrap,
        afterContent: after.content, afterDisplay: after.display });
    }
    return out;
  });
  for (const r of rows) { r.route = name; r.status = res.status(); }
  all.push(...rows);
  console.log(`${name.padEnd(14)} status ${res.status()} external links printed ${String(rows.length).padStart(3)}`);
  await page.close();
}
writeFileSync(`${OUT}/links-${tag}.json`, JSON.stringify(all, null, 1));
console.log("TOTAL external links in the print DOM:", all.length);
const by = new Map();
for (const r of all) by.set(r.chain, (by.get(r.chain) || 0) + 1);
for (const [k, v] of [...by].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(4), k);
await browser.close();
