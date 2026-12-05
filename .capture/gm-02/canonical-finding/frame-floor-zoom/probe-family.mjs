// W41 — РЕД.113 family census. One disease class: a box whose height floor is
// absolute (px, or an aspect-ratio with no floor) while the type it carries is
// in rem, clipped by overflow:hidden. Text-only zoom grows the type and not the
// box, so the tail of the text is cut with no scrollbar.
//
// Three live carriers:
//   home         .coverReelLink          aspect-ratio 2.39/1, no floor
//   six-lenses   <module>_frame          min-height 620px / 560px / 470px
//   living-frame <module>_frame          min-height 310px / 390px  (W40 carrier)
//
// Sweep width x zoom and count characters painted outside the padding box.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const TAG = process.argv[3] || "base";
const CSSARG = process.argv[4] || "";
// A JSON map {route: css} keeps an injected candidate on its own carrier: the
// six-lenses module class and the living-frame module class both end in _frame,
// so a single global stylesheet would contaminate the other carrier's numbers.
let CSSMAP = null, CSS = "";
if (CSSARG.trim().startsWith("{")) CSSMAP = JSON.parse(CSSARG);
else CSS = CSSARG;
const WIDTHS = [320, 360, 390, 480, 640, 681, 720, 721, 768, 860, 1024, 1080, 1081, 1200, 1440];
const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];
const CARRIERS = [
  ["home", "/", ".coverReelLink"],
  ["six-lenses", "/labs/six-lenses", 'div[class$="_frame"]'],
  ["living-frame", "/labs/living-frame", 'div[class$="_frame"]'],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path, sel] of CARRIERS) {
  for (const width of WIDTHS) {
    const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(1600);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
      const s = document.createElement("style");
      s.textContent = "*{content-visibility:visible !important;}";
      document.head.appendChild(s);
    });
    const css = CSSMAP ? (CSSMAP[route] || "") : CSS;
    if (css) await page.addStyleTag({ content: css });
    for (const zoom of ZOOMS) {
      const r = await page.evaluate(async ({ route, width, zoom, sel }) => {
        document.documentElement.style.fontSize = (16 * zoom) + "px";
        void document.body.offsetHeight;
        await new Promise((r) => setTimeout(r, 220));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const boxes = [...document.querySelectorAll(sel)];
        let lost = 0, kept = 0, lostText = "";
        const geom = [];
        for (const fr of boxes) {
          const cs = getComputedStyle(fr);
          const b = fr.getBoundingClientRect();
          if (b.width < 2 || b.height < 2) continue;
          const bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
          const bottom = b.bottom - bb, top = b.top + bt;
          geom.push({ h: +b.height.toFixed(2), w: +b.width.toFixed(2), minH: cs.minHeight,
                      scrollH: fr.scrollHeight, clientH: fr.clientHeight });
          const w = document.createTreeWalker(fr, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = w.nextNode())) {
            const txt = n.textContent || "";
            if (!txt.trim()) continue;
            const el = n.parentElement;
            if (!el || !el.checkVisibility({ checkVisibilityCSS: true })) continue;
            let hid = false;
            for (let a = el; a && a !== fr.parentElement; a = a.parentElement) {
              const ac = getComputedStyle(a);
              if (/visuallyHidden|srOnly/.test(String(a.className || "")) ||
                  ac.visibility === "hidden" || ac.display === "none" || ac.opacity === "0") { hid = true; break; }
            }
            if (hid) continue;
            const rng = document.createRange();
            for (let i = 0; i < txt.length; i++) {
              if (!txt[i].trim()) continue;
              rng.setStart(n, i); rng.setEnd(n, i + 1);
              const rb = rng.getBoundingClientRect();
              if (rb.width === 0 && rb.height === 0) continue;
              if (rb.bottom > bottom + 0.5 || rb.top < top - 0.5) { lost++; lostText += txt[i]; }
              else kept++;
            }
          }
        }
        return { route, width, zoom, boxes: boxes.length, lost, kept, lostText: lostText.slice(0, 80), geom };
      }, { route, width, zoom, sel });
      rows.push(r);
    }
    const mine = rows.filter((x) => x.route === route && x.width === width);
    const bad = mine.filter((x) => x.lost > 0);
    console.log(`${route.padEnd(13)} ${String(width).padStart(5)} zooms=${mine.length} losing=${String(bad.length).padStart(2)}` +
      (bad.length ? `  zooms=[${bad.map(x=>x.zoom).join(",")}] worst=${Math.max(...bad.map(x=>x.lost))}` : ""));
    await page.close();
  }
}
writeFileSync(`${OUT}/family-${TAG}.json`, JSON.stringify({ tag: TAG, css: CSSMAP || CSS, rows }, null, 1));
const bad = rows.filter((x) => x.lost > 0);
console.log(`\nCASES: ${rows.length}; LOSING: ${bad.length}; CHARS LOST: ${bad.reduce((a,x)=>a+x.lost,0)}`);
for (const [route] of CARRIERS) {
  const m = rows.filter((x) => x.route === route);
  const b = m.filter((x) => x.lost > 0);
  console.log(`  ${route.padEnd(13)} ${b.length}/${m.length} losing, ${b.reduce((a,x)=>a+x.lost,0)} chars`);
}
await br.close();
