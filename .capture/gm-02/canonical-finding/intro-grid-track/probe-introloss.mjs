// W42 — РЕД.114 loss sweep for the lab intro headers.
// `.intro` is a single-column grid with an implicit `auto` track. Grid items
// carry min-width:auto, so the track cannot shrink below the min-content of the
// widest unbreakable word — the H1's longest word. The container's own definite
// width is then ignored, every item overflows right, and .appShell{overflow:clip}
// cuts it with pageSpill == 0.
//
// Counts characters painted outside the viewport that no scroller can reach,
// restricted to the intro subtree, across width x zoom for all six labs.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w42"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3234";
const TAG = process.argv[3] || "base";
const CSS = process.argv[4] || "";
const WIDTHS = [320, 360, 390, 480, 640, 768, 1024, 1440];
const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];
const LABS = [
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path] of LABS) {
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
    if (CSS) await page.addStyleTag({ content: CSS });
    for (const zoom of ZOOMS) {
      const r = await page.evaluate(async ({ route, width, zoom }) => {
        document.documentElement.style.fontSize = (16 * zoom) + "px";
        void document.body.offsetHeight;
        await new Promise((r) => setTimeout(r, 220));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const intro = [...document.querySelectorAll("header")].find((h) => /_intro$/.test(String(h.className || "")));
        if (!intro) return null;
        const cs = getComputedStyle(intro);
        const docW = document.documentElement.clientWidth;
        const ib = intro.getBoundingClientRect();
        let lost = 0, kept = 0, lostText = "";
        const w = document.createTreeWalker(intro, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const t = n.textContent || ""; if (!t.trim()) continue;
          const el = n.parentElement;
          if (!el || !el.checkVisibility({ checkVisibilityCSS: true })) continue;
          let hid = false;
          for (let a = el; a && a !== intro.parentElement; a = a.parentElement) {
            const ac = getComputedStyle(a);
            if (/visuallyHidden|srOnly/.test(String(a.className || "")) ||
                ac.visibility === "hidden" || ac.display === "none" || ac.opacity === "0") { hid = true; break; }
          }
          if (hid) continue;
          const rng = document.createRange();
          for (let i = 0; i < t.length; i++) {
            if (!t[i].trim()) continue;
            rng.setStart(n, i); rng.setEnd(n, i + 1);
            const rb = rng.getBoundingClientRect();
            if (rb.width === 0 && rb.height === 0) continue;
            if (rb.right > docW + 0.5 || rb.left < -0.5) { lost++; lostText += t[i]; } else kept++;
          }
        }
        return { route, width, zoom, track: cs.gridTemplateColumns,
                 introW: +ib.width.toFixed(2), introRight: +ib.right.toFixed(2),
                 docW, lost, kept, lostText: lostText.slice(0, 70),
                 pageSpill: document.documentElement.scrollWidth - docW };
      }, { route, width, zoom });
      if (r) rows.push(r);
    }
    const mine = rows.filter((x) => x.route === route && x.width === width);
    const bad = mine.filter((x) => x.lost > 0);
    console.log(`${route.padEnd(14)} ${String(width).padStart(4)} zooms=${mine.length} losing=${String(bad.length).padStart(2)}` +
      (bad.length ? `  zooms=[${bad.map(x=>x.zoom).join(",")}] worst=${Math.max(...bad.map(x=>x.lost))}` : ""));
    await page.close();
  }
}
writeFileSync(`${OUT}/introloss-${TAG}.json`, JSON.stringify({ tag: TAG, css: CSS, rows }, null, 1));
const bad = rows.filter((x) => x.lost > 0);
console.log(`\nCASES: ${rows.length}; LOSING: ${bad.length}; CHARS LOST: ${bad.reduce((a,x)=>a+x.lost,0)}`);
for (const [route] of LABS) {
  const m = rows.filter((x) => x.route === route), b = m.filter((x) => x.lost > 0);
  console.log(`  ${route.padEnd(14)} ${b.length}/${m.length} losing, ${b.reduce((a,x)=>a+x.lost,0)} chars`);
}
await br.close();
