// W37 — orphans/widows computes to 3 on these paragraphs, yet the sheet leaves
// 2 lines on the arriving page. Dump the full ancestor chain of each violating
// paragraph: display, break properties, and whether an ancestor establishes a
// grid/flex formatting context, which is where Chromium stops honouring them.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const HEADS = [
  "Уир искал натуру во Флориде",
  "Отдельная инженерная задача",
  "Производственный факт сам по себе",
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show/making`, { waitUntil: "load" });
await page.waitForTimeout(2200);
await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
await page.emulateMedia({ media: "print" });
await page.waitForTimeout(1800);
await page.evaluate(() => { void document.body.offsetHeight; });
await page.waitForTimeout(600);
const out = await page.evaluate((heads) => {
  const norm = (s) => s.replace(/\s+/g, " ").trim();
  const res = [];
  for (const h of heads) {
    const el = [...document.querySelectorAll("p")].find((p) => norm(p.textContent).startsWith(h));
    if (!el) { res.push({ head: h, missing: true }); continue; }
    const chain = [];
    let n = el;
    while (n && n !== document.documentElement) {
      const cs = getComputedStyle(n);
      chain.push({
        tag: n.tagName, cls: String(n.className || "").slice(0, 46),
        display: cs.display, orphans: cs.orphans, widows: cs.widows,
        breakInside: cs.breakInside, breakAfter: cs.breakAfter, breakBefore: cs.breakBefore,
        cols: cs.gridTemplateColumns === "none" ? "" : cs.gridTemplateColumns.slice(0, 40),
        h: Math.round(n.getBoundingClientRect().height),
      });
      n = n.parentElement;
    }
    res.push({ head: h, text: norm(el.textContent).slice(0, 90), chain });
  }
  return res;
}, HEADS);
writeFileSync("/tmp/w37/ancestors.json", JSON.stringify(out, null, 1));
for (const r of out) {
  console.log(`\n=== ${r.head}`);
  if (r.missing) { console.log("  MISSING"); continue; }
  for (const c of r.chain) {
    console.log(`  ${c.tag.padEnd(8)} ${c.cls.padEnd(46)} disp=${c.display.padEnd(12)} orph=${c.orphans} wid=${c.widows} bi=${c.breakInside.padEnd(5)} ba=${c.breakAfter.padEnd(5)} h=${c.h} ${c.cols}`);
  }
}
await br.close();
