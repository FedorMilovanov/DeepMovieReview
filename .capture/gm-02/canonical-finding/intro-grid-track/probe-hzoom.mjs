// W42 — horizontal loss under text-only zoom (WCAG 1.4.4).
// W40 closed horizontal overflow at the shipped root; W41 closed vertical loss
// under zoom. The horizontal direction under zoom has never been measured:
// rem-based type, gaps and padding grow while px-based tracks and max-widths do
// not, so a line can run past its clipping box or past the viewport.
//
// For every visible text node, find the nearest ancestor that clips horizontally
// (overflow-x hidden/clip) and count characters painted outside its padding box.
// If no ancestor clips, the viewport is the boundary. Scrolling containers are
// reported separately: their content is reachable, so it is not a loss.
//
// Lessons carried in from W41:
//   - check the text's OWN ancestry for .visuallyHidden, not just the clipper
//   - neutralise content-visibility, whose placeholder rects fabricate geometry
//   - take the independent variable from the injected declaration, not from
//     getComputedStyle, which only ever returns used pixels
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w42"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3234";
const TAG = process.argv[3] || "base";
const WIDTHS = [320, 390, 768, 1024, 1440];
const ZOOMS = [1, 1.5, 2, 3];
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"],
  ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path] of ROUTES) {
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
      s.textContent = "*{content-visibility:visible !important;contain-intrinsic-size:auto !important;}";
      document.head.appendChild(s);
    });
    for (const zoom of ZOOMS) {
      const r = await page.evaluate(async ({ route, width, zoom }) => {
        document.documentElement.style.fontSize = (16 * zoom) + "px";
        void document.body.offsetHeight;
        await new Promise((r) => setTimeout(r, 260));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const docW = document.documentElement.clientWidth;
        const desc = (el) => el.tagName + (String(el.className || "") ? "." + String(el.className).slice(0, 44) : "");
        const intentional = (el, stop) => {
          for (let a = el; a && a !== stop; a = a.parentElement) {
            const cs = getComputedStyle(a);
            if (/visuallyHidden|srOnly/.test(String(a.className || ""))) return true;
            if (cs.visibility === "hidden" || cs.display === "none" || cs.opacity === "0") return true;
            if (cs.clipPath.includes("inset(50%)")) return true;
            const b = a.getBoundingClientRect();
            if (b.width <= 1 && b.height <= 1) return true;
          }
          return false;
        };
        const boundaryOf = (el) => {
          for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
            const cs = getComputedStyle(a);
            if (/hidden|clip/.test(cs.overflowX)) {
              const b = a.getBoundingClientRect();
              return { el: a, left: b.left + (parseFloat(cs.borderLeftWidth) || 0),
                       right: b.right - (parseFloat(cs.borderRightWidth) || 0),
                       scrolls: false, kind: "clip" };
            }
            if (/auto|scroll/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + 1) {
              return { el: a, left: 0, right: docW, scrolls: true, kind: "scroller" };
            }
          }
          return { el: null, left: 0, right: docW, scrolls: false, kind: "viewport" };
        };
        const losses = new Map();
        let chars = 0;
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const txt = n.textContent || "";
          if (!txt.trim()) continue;
          const el = n.parentElement;
          if (!el || !el.checkVisibility({ checkVisibilityCSS: true })) continue;
          const bd = boundaryOf(el);
          if (bd.scrolls) continue;
          if (intentional(el, bd.el ? bd.el.parentElement : document.documentElement)) continue;
          const rng = document.createRange();
          let lost = 0, lostText = "";
          for (let i = 0; i < txt.length; i++) {
            if (!txt[i].trim()) continue;
            rng.setStart(n, i); rng.setEnd(n, i + 1);
            const rb = rng.getBoundingClientRect();
            if (rb.width === 0 && rb.height === 0) continue;
            chars++;
            if (rb.right > bd.right + 0.5 || rb.left < bd.left - 0.5) { lost++; lostText += txt[i]; }
          }
          if (lost > 0) {
            const key = `${bd.kind}|${bd.el ? desc(bd.el) : "viewport"}|${desc(el)}`;
            const cur = losses.get(key) || { boundary: bd.kind, clipper: bd.el ? desc(bd.el) : "viewport",
                                             owner: desc(el), lost: 0, samples: [] };
            cur.lost += lost;
            if (cur.samples.length < 3) cur.samples.push({ text: txt.replace(/\s+/g, " ").trim().slice(0, 46), lostText: lostText.slice(0, 40) });
            losses.set(key, cur);
          }
        }
        const list = [...losses.values()].sort((a, b) => b.lost - a.lost);
        return { route, width, zoom, chars, docScrollW: document.documentElement.scrollWidth,
                 docClientW: docW, pageSpill: document.documentElement.scrollWidth - docW,
                 groups: list.length, lost: list.reduce((a, x) => a + x.lost, 0), hits: list.slice(0, 14) };
      }, { route, width, zoom });
      rows.push(r);
      console.log(`${route.padEnd(14)} ${String(width).padStart(4)} z=${String(zoom).padEnd(4)} chars=${String(r.chars).padStart(5)} pageSpill=${String(r.pageSpill).padStart(4)} groups=${String(r.groups).padStart(3)} lost=${String(r.lost).padStart(4)}` +
        (r.lost ? `  ${r.hits[0].clipper.slice(0,30)} <- ${r.hits[0].owner.slice(0,26)} "${(r.hits[0].samples[0]?.lostText||"").slice(0,20)}"` : ""));
    }
    await page.close();
  }
}
writeFileSync(`${OUT}/hzoom-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const bad = rows.filter((x) => x.lost > 0);
console.log(`\nCASES: ${rows.length}; WITH LOSS: ${bad.length}; CHARS LOST: ${bad.reduce((a,x)=>a+x.lost,0)}`);
const byZoom = {};
for (const b of bad) byZoom[b.zoom] = (byZoom[b.zoom] || 0) + 1;
console.log("cases with loss by zoom:", JSON.stringify(byZoom));
const owners = {};
for (const b of bad) for (const h of b.hits) {
  const k = `${h.boundary}:${h.clipper} <- ${h.owner}`;
  (owners[k] ||= { n: 0, lost: 0, ex: null });
  owners[k].n++; owners[k].lost += h.lost;
  if (!owners[k].ex) owners[k].ex = `${b.route}@${b.width}/z${b.zoom} "${h.samples[0]?.lostText || ""}"`;
}
console.log("\n--- owners ---");
for (const [k, v] of Object.entries(owners).sort((a, b) => b[1].lost - a[1].lost).slice(0, 25))
  console.log(`  ${String(v.lost).padStart(5)} chars  ${String(v.n).padStart(3)}x  ${k}   ${v.ex}`);
await br.close();
