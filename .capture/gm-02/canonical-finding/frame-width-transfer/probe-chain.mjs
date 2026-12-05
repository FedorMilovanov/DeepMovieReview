// W40 — walk the ancestor chain of the living-frame caption and report every
// box, its computed width constraints and its overflow, so the element that
// actually refuses to fit is identified rather than guessed.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w40"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const TAG = process.argv[3] || "base";
const WIDTHS = [320, 390, 768, 1440];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const width of WIDTHS) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/labs/living-frame`, { waitUntil: "load" });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("details")) d.open = true;
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
  });
  await page.waitForTimeout(900);
  const r = await page.evaluate((width) => {
    const cap = [...document.querySelectorAll("*")].find((e) => /frameCaption/.test(String(e.className || "")));
    if (!cap) return { width, missing: true };
    const chain = [];
    for (let p = cap; p && p !== document.documentElement; p = p.parentElement) {
      const b = p.getBoundingClientRect(); const s = getComputedStyle(p);
      chain.push({ tag: p.tagName, cls: String(p.className || "").slice(0, 52),
                   x: +b.x.toFixed(1), right: +b.right.toFixed(1), w: +b.width.toFixed(1),
                   width: s.width, minWidth: s.minWidth, maxWidth: s.maxWidth,
                   display: s.display, gridTemplateColumns: s.gridTemplateColumns.slice(0, 60),
                   overflowX: s.overflowX, aspectRatio: s.aspectRatio,
                   flex: s.flex, position: s.position,
                   scrollW: p.scrollWidth, clientW: p.clientWidth });
    }
    return { width, docW: document.documentElement.clientWidth, chain };
  }, width);
  rows.push(r);
  console.log(`\n=== viewport ${width} (docW ${r.docW}) ===`);
  for (const c of r.chain || []) {
    const flag = c.right > r.docW + 1 ? "  <-- PAST VIEWPORT" : "";
    console.log(`  ${c.tag}.${c.cls}`);
    console.log(`     box[${c.x}..${c.right}] w=${c.w} cssWidth=${c.width} minW=${c.minWidth} maxW=${c.maxWidth} disp=${c.display} ovf=${c.overflowX} ar=${c.aspectRatio} scrollW=${c.scrollW}/${c.clientW}${flag}`);
    if (c.gridTemplateColumns !== "none") console.log(`     grid-cols: ${c.gridTemplateColumns}`);
  }
  await page.close();
}
writeFileSync(`${OUT}/chain-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
await br.close();
