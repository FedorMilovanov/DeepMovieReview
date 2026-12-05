// W39 — why does a whole sheet carry only 85 characters?
// Measure the tail of the sources module under a faithful paper box: the two
// adjacent notes, their margins, the empty list that follows, and how much
// room the previous sheet actually had left.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w39"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3225";
const ROUTES = [["fast", "/films/the-fast-and-the-furious"], ["second", "/films/second-fixture"],
                ["truman", "/films/the-truman-show"], ["pilot", "/films/pilot-film"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2100);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.addStyleTag({ content: "html { width: 680px !important; }" });
  await page.waitForTimeout(1600);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(400);
  const r = await page.evaluate((route) => {
    const sec = document.querySelector('[class*="filmSourcesMethod"]');
    if (!sec) return { route, missing: true };
    const box = (el) => { const b = el.getBoundingClientRect();
      return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
    const notes = [...sec.querySelectorAll(':scope > p[class*="sectionIntro"]')].map((p) => {
      const cs = getComputedStyle(p);
      return { box: box(p), text: p.textContent.replace(/\s+/g, " ").trim().slice(0, 70),
               marginTop: cs.marginTop, marginBottom: cs.marginBottom,
               fontSize: cs.fontSize, lineHeight: cs.lineHeight,
               breakBefore: cs.breakBefore, breakAfter: cs.breakAfter, breakInside: cs.breakInside,
               lines: p.getClientRects().length };
    });
    const list = sec.querySelector(":scope > ol");
    const lcs = list ? getComputedStyle(list) : null;
    return { route, section: box(sec), notes,
             sectionBreakInside: getComputedStyle(sec).breakInside,
             list: list ? { box: box(list), children: list.children.length,
                            marginTop: lcs.marginTop, borderTop: lcs.borderTopWidth,
                            display: lcs.display, height: lcs.height } : null };
  }, route);
  all.push(r);
  console.log(`\n=== ${route} ===`);
  if (r.missing) { console.log("  no sources module"); continue; }
  console.log(`  section h=${r.section.h} breakInside=${r.sectionBreakInside}`);
  for (const n of r.notes) console.log(`  note y=${n.box.y} h=${n.box.h} lines=${n.lines} mt=${n.marginTop} mb=${n.marginBottom} fs=${n.fontSize}/${n.lineHeight} bb=${n.breakBefore} ba=${n.breakAfter} :: ${n.text.slice(0,52)}`);
  if (r.list) console.log(`  list y=${r.list.box.y} h=${r.list.box.h} children=${r.list.children} mt=${r.list.marginTop} border=${r.list.borderTop} display=${r.list.display}`);
  await page.close();
}
writeFileSync(`${OUT}/tail.json`, JSON.stringify(all, null, 1));
await br.close();
