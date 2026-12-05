// W41 — on-screen text overprint. Two different text elements painting on top of
// each other is invisible to every geometry probe: both boxes are "in bounds",
// nothing overflows, no scrollHeight grows. The print side has collide.py; the
// screen side has never been measured.
//
// Method: per-character Range rects for every visible text node, bucketed into
// horizontal bands, then pairwise overlap between rects belonging to DIFFERENT
// text owners. Overlap is reported as a fraction of the smaller rect, so a big
// heading crossing a small label is caught. Same-owner rects (wrapped lines of
// one paragraph) are never compared.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const TAG = process.argv[3] || "base";
const WIDTHS = [320, 390, 768, 1440];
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
    await page.waitForTimeout(1800);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
      // content-visibility:auto skips rendering off-screen subtrees; their
      // descendants then return placeholder client rects that all collapse onto
      // the same box, which fabricates hundreds of static-flow "collisions".
      const s = document.createElement("style");
      s.textContent = "*{content-visibility:visible !important;contain-intrinsic-size:auto !important;}";
      document.head.appendChild(s);
      void document.body.offsetHeight;
    });
    await page.waitForTimeout(700);
    const r = await page.evaluate(({ route, width }) => {
      const desc = (el) => el.tagName + (String(el.className || "") ? "." + String(el.className).slice(0, 42) : "");
      const skip = (el) => {
        for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
          const cs = getComputedStyle(a);
          const cls = String(a.className || "");
          if (/visuallyHidden|srOnly/.test(cls)) return true;
          if (cs.visibility === "hidden" || cs.display === "none" || cs.opacity === "0") return true;
          if (cs.clipPath.includes("inset(50%)")) return true;
          const b = a.getBoundingClientRect();
          if (b.width <= 1 && b.height <= 1) return true;
        }
        return false;
      };
      // one record per text-bearing element, with its union of char rects
      const items = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode())) {
        const txt = (n.textContent || "").trim();
        if (!txt) continue;
        const el = n.parentElement;
        if (!el || skip(el)) continue;
        const cs = getComputedStyle(el);
        // aria-hidden decoration is still painted, so keep it, but tag it
        const rng = document.createRange();
        rng.selectNodeContents(n);
        const rects = [...rng.getClientRects()].filter((b) => b.width > 1 && b.height > 1);
        if (!rects.length) continue;
        items.push({ el, owner: el, desc: desc(el),
                     text: txt.replace(/\s+/g, " ").slice(0, 46),
                     ariaHidden: !!el.closest("[aria-hidden='true']"),
                     z: cs.zIndex, pos: cs.position,
                     rects: rects.map((b) => ({ x: b.x, y: b.y + window.scrollY, w: b.width, h: b.height })) });
      }
      // bucket by 40px horizontal bands to keep the pairwise pass cheap
      const bands = new Map();
      items.forEach((it, i) => {
        for (const b of it.rects) {
          const k0 = Math.floor(b.y / 40), k1 = Math.floor((b.y + b.h) / 40);
          for (let k = k0; k <= k1; k++) {
            if (!bands.has(k)) bands.set(k, new Set());
            bands.get(k).add(i);
          }
        }
      });
      // Occlusion: an opaque ancestor that paints above the other text hides it
      // rather than overprinting it. The footer's experience panel opens upward
      // over the article with background rgb(5 5 5) and z-index 80 -- that is a
      // popover doing its job, not two texts sharing ink.
      const opaqueCover = (it) => {
        const covers = [];
        for (let a = it.owner; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          const bg = cs.backgroundColor;
          const m = bg.match(/rgba?\(([^)]+)\)/);
          if (m) {
            const parts = m[1].split(/[,\s\/]+/).filter(Boolean);
            const alpha = parts.length >= 4 ? parseFloat(parts[3]) : 1;
            if (alpha >= 0.99) {
              const b = a.getBoundingClientRect();
              covers.push({ el: a, rect: { x: b.x, y: b.y + window.scrollY, w: b.width, h: b.height },
                            z: cs.zIndex === "auto" ? null : Number(cs.zIndex) });
            }
          }
        }
        return covers;
      };
      const covers = items.map(opaqueCover);
      const stackZ = (it) => {
        let best = 0;
        for (let a = it.owner; a && a !== document.body; a = a.parentElement) {
          const z = getComputedStyle(a).zIndex;
          if (z !== "auto") best = Math.max(best, Number(z) || 0);
        }
        return best;
      };
      const zi = items.map(stackZ);
      // Only the SHARED region matters. A long paragraph line can start left of
      // the popover and run under it; the part outside stays visible, the part
      // inside is painted over. Testing whole rects missed exactly that.
      const occludes = (hi, lo, region) => {
        for (const c of covers[hi]) {
          if (c.el.contains(items[lo].owner)) continue;
          const r = c.rect;
          const inside = region.x >= r.x - 0.5 && region.y >= r.y - 0.5 &&
                         region.x + region.w <= r.x + r.w + 0.5 &&
                         region.y + region.h <= r.y + r.h + 0.5;
          if (!inside) continue;
          if (zi[hi] > zi[lo]) return true;
          if (zi[hi] === zi[lo] &&
              (items[hi].owner.compareDocumentPosition(items[lo].owner) & Node.DOCUMENT_POSITION_PRECEDING)) return true;
        }
        return false;
      };
      const pairs = new Set();
      const hits = [];
      for (const idxs of bands.values()) {
        const list = [...idxs];
        for (let a = 0; a < list.length; a++) {
          for (let b = a + 1; b < list.length; b++) {
            const A = items[list[a]], B = items[list[b]];
            if (A.owner === B.owner) continue;
            // ancestor/descendant text never overprints itself in practice
            if (A.owner.contains(B.owner) || B.owner.contains(A.owner)) continue;
            const pk = list[a] + ":" + list[b];
            if (pairs.has(pk)) continue;
            let best = 0, bestRect = null;
            for (const ra of A.rects) for (const rb of B.rects) {
              const ox = Math.min(ra.x + ra.w, rb.x + rb.w) - Math.max(ra.x, rb.x);
              const oy = Math.min(ra.y + ra.h, rb.y + rb.h) - Math.max(ra.y, rb.y);
              if (ox <= 0 || oy <= 0) continue;
              const area = ox * oy;
              const small = Math.min(ra.w * ra.h, rb.w * rb.h);
              const f = area / small;
              if (f > best) { best = f; bestRect = { ox: +ox.toFixed(1), oy: +oy.toFixed(1),
                y: +Math.max(ra.y, rb.y).toFixed(1),
                region: { x: Math.max(ra.x, rb.x), y: Math.max(ra.y, rb.y), w: ox, h: oy } }; }
            }
            if (best >= 0.3) {
              pairs.add(pk);
              if (occludes(list[a], list[b], bestRect.region) || occludes(list[b], list[a], bestRect.region)) continue;
              hits.push({ frac: +best.toFixed(3), ...bestRect,
                          a: A.desc, aText: A.text, aAria: A.ariaHidden, aPos: A.pos, aZ: A.z,
                          b: B.desc, bText: B.text, bAria: B.ariaHidden, bPos: B.pos, bZ: B.z });
            }
          }
        }
      }
      hits.sort((x, y) => y.frac - x.frac);
      return { route, width, textItems: items.length, collisions: hits.length, hits: hits.slice(0, 40) };
    }, { route, width });
    rows.push(r);
    console.log(`${route.padEnd(14)} ${String(width).padStart(4)} text-items=${String(r.textItems).padStart(4)} collisions=${String(r.collisions).padStart(3)}` +
      (r.collisions ? `  worst=${r.hits[0].frac} ${r.hits[0].a.slice(0,28)} × ${r.hits[0].b.slice(0,28)}` : ""));
    await page.close();
  }
}
writeFileSync(`${OUT}/collide-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const bad = rows.filter((x) => x.collisions > 0);
console.log(`\nCASES: ${rows.length}; WITH COLLISIONS: ${bad.length}; TOTAL PAIRS: ${rows.reduce((a,x)=>a+x.collisions,0)}`);
await br.close();
