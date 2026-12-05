// W40 — the living-frame caption at narrow widths.
// .frameMeta/.frameCaption are position:absolute with left+right set,
// display:flex, justify-content:space-between. Flex items default to
// min-width:auto, so they refuse to shrink below min-content and overflow the
// box; .frame{overflow:hidden} then cuts the tail with no scrollbar.
// Measure the container, each item, its min-content width, and — decisively —
// which characters of the caption actually survive inside the frame.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w40"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const TAG = process.argv[3] || "base";
const EXTRA = process.argv[4] || "";
const WIDTHS = [320, 360, 390, 414, 480, 600, 768, 1024, 1440];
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
  if (EXTRA) await page.addStyleTag({ content: EXTRA });
  await page.waitForTimeout(900);
  const r = await page.evaluate((width) => {
    const frame = document.querySelector('[class*="frame"]');
    const frames = [...document.querySelectorAll("*")].filter((e) => /_frame\b|^frame$/.test(String(e.className || "")) || /frame/i.test(String(e.className||"")) );
    const cap = [...document.querySelectorAll("*")].find((e) => /frameCaption/.test(String(e.className || "")));
    const meta = [...document.querySelectorAll("*")].find((e) => /frameMeta/.test(String(e.className || "")));
    if (!cap) return { width, missing: true };
    const box = cap.closest('[class*="frame"]') || cap.parentElement;
    const bb = box.getBoundingClientRect();
    const cb = cap.getBoundingClientRect();
    const cs = getComputedStyle(cap);
    const items = [...cap.children].map((el) => {
      const b = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      // per-character survival inside the frame box
      const txt = el.textContent || "";
      const node = el.firstChild;
      let lost = 0, kept = 0, lostText = "";
      if (node && node.nodeType === 3) {
        const rg = document.createRange();
        for (let i = 0; i < txt.length; i++) {
          rg.setStart(node, i); rg.setEnd(node, i + 1);
          const rb = rg.getBoundingClientRect();
          if (rb.width === 0 && rb.height === 0) continue;
          if (rb.right > bb.right + 0.5 || rb.left < bb.left - 0.5) { lost++; lostText += txt[i]; }
          else kept++;
        }
      }
      const rects = el.getClientRects().length;
      return { tag: el.tagName, text: txt.slice(0, 60),
               x: +b.x.toFixed(1), right: +b.right.toFixed(1), w: +b.width.toFixed(1),
               minWidth: s.minWidth, flexShrink: s.flexShrink, flexBasis: s.flexBasis,
               maxWidth: s.maxWidth, whiteSpace: s.whiteSpace, letterSpacing: s.letterSpacing,
               fontSize: s.fontSize, lines: rects, kept, lost, lostText: lostText.slice(0, 60) };
    });
    return { width, docW: document.documentElement.clientWidth,
             frame: { x: +bb.x.toFixed(1), right: +bb.right.toFixed(1), w: +bb.width.toFixed(1),
                      overflow: getComputedStyle(box).overflow },
             caption: { x: +cb.x.toFixed(1), right: +cb.right.toFixed(1), w: +cb.width.toFixed(1),
                        display: cs.display, gap: cs.gap, flexWrap: cs.flexWrap,
                        scrollW: cap.scrollWidth, clientW: cap.clientWidth },
             meta: meta ? { scrollW: meta.scrollWidth, clientW: meta.clientWidth,
                            items: [...meta.children].map((e) => ({ w: +e.getBoundingClientRect().width.toFixed(1),
                                                                     right: +e.getBoundingClientRect().right.toFixed(1),
                                                                     text: (e.textContent||"").slice(0,44) })) } : null,
             items };
  }, width);
  rows.push(r);
  if (r.missing) { console.log(`${width}: caption missing`); continue; }
  const lost = r.items.reduce((a, b) => a + b.lost, 0);
  console.log(`${String(width).padStart(4)} frame[${r.frame.x}..${r.frame.right}] cap w=${r.caption.w} scrollW=${r.caption.scrollW} LOST=${lost}`);
  for (const it of r.items) console.log(`      ${it.tag} w=${it.w} right=${it.right} minW=${it.minWidth} shrink=${it.flexShrink} lines=${it.lines} kept=${it.kept} lost=${it.lost} ${it.lost ? JSON.stringify(it.lostText) : ""}`);
  await page.close();
}
writeFileSync(`${OUT}/caption-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
await br.close();
