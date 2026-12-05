// W40 / РЕД.112 — how much of the frame is actually cut, per width.
// `.frame` sets aspect-ratio plus min-height. When the container is too narrow
// to reach min-height at that ratio, the ratio transfers the height back into
// the WIDTH: 390px * 4/3 = 520px, and 310px * 2.39 = 740.9px. The frame then
// overflows its own parent and `.appShell{overflow:clip}` cuts it with no
// scrollbar, so document.scrollWidth never reports a spill.
//
// Loss is measured against the VIEWPORT edge (what the reader can see), not
// against the frame box, which is itself oversized.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w40"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const TAG = process.argv[3] || "base";
const EXTRA = process.argv[4] || "";
const WIDTHS = [320, 360, 390, 414, 480, 520, 560, 600, 680, 720, 721, 740, 768, 787, 800, 900, 1024, 1440];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const width of WIDTHS) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/labs/living-frame`, { waitUntil: "load" });
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("details")) d.open = true;
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
  });
  if (EXTRA) await page.addStyleTag({ content: EXTRA });
  await page.waitForTimeout(800);
  const r = await page.evaluate((width) => {
    const docW = document.documentElement.clientWidth;
    const cap = [...document.querySelectorAll("*")].find((e) => /frameCaption/.test(String(e.className || "")));
    const meta = [...document.querySelectorAll("*")].find((e) => /frameMeta/.test(String(e.className || "")));
    const frame = [...document.querySelectorAll("*")].find((e) => /_frame$/.test(String(e.className || "")));
    const sec = frame?.parentElement;
    if (!cap || !frame) return { width, missing: true };
    const fb = frame.getBoundingClientRect(), sb = sec.getBoundingClientRect();
    const fs = getComputedStyle(frame);
    const visibleRight = Math.min(fb.right, docW);
    const measure = (root) => {
      let kept = 0, lost = 0, lostText = "";
      for (const el of root.querySelectorAll("*")) {
        for (const node of el.childNodes) {
          if (node.nodeType !== 3) continue;
          const txt = node.nodeValue; const rg = document.createRange();
          for (let i = 0; i < txt.length; i++) {
            if (!txt[i].trim()) continue;
            rg.setStart(node, i); rg.setEnd(node, i + 1);
            const rb = rg.getBoundingClientRect();
            if (rb.width === 0 && rb.height === 0) continue;
            if (rb.right > visibleRight + 0.5) { lost++; lostText += txt[i]; } else kept++;
          }
        }
      }
      return { kept, lost, lostText: lostText.slice(0, 80) };
    };
    const c = measure(cap), m = measure(meta);
    return { width, docW,
             frame: { x: +fb.x.toFixed(1), right: +fb.right.toFixed(1), w: +fb.width.toFixed(1),
                      h: +fb.height.toFixed(1), aspectRatio: fs.aspectRatio, minHeight: fs.minHeight,
                      cssWidth: fs.width },
             parent: { w: +sb.width.toFixed(1), right: +sb.right.toFixed(1) },
             overflowParent: +(fb.width - sb.width).toFixed(1),
             overflowViewport: +(fb.right - docW).toFixed(1),
             caption: c, meta: m,
             pageSpill: document.documentElement.scrollWidth - docW };
  }, width);
  rows.push(r);
  if (r.missing) { console.log(`${width}: missing`); continue; }
  console.log(`${String(width).padStart(4)} frame w=${String(r.frame.w).padStart(6)} h=${String(r.frame.h).padStart(5)} ar=${r.frame.aspectRatio.padEnd(9)} minH=${r.frame.minHeight.padEnd(6)} parent=${String(r.parent.w).padStart(6)} overParent=${String(r.overflowParent).padStart(6)} overVp=${String(r.overflowViewport).padStart(6)} capLost=${String(r.caption.lost).padStart(3)} metaLost=${String(r.meta.lost).padStart(3)} pageSpill=${r.pageSpill}`);
  await page.close();
}
writeFileSync(`${OUT}/loss-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const bad = rows.filter((r) => !r.missing && (r.caption.lost > 0 || r.meta.lost > 0));
console.log(`\nWIDTHS WITH CUT TEXT: ${bad.length} / ${rows.length}`);
for (const b of bad) console.log(`  ${b.width}: caption lost ${b.caption.lost} ${JSON.stringify(b.caption.lostText)} | meta lost ${b.meta.lost} ${JSON.stringify(b.meta.lostText)}`);
await br.close();
