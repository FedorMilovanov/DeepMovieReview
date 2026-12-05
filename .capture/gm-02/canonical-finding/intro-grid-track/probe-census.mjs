// W42 — census of the mechanism: a single-column grid whose `auto` track is
// sized to the min-content of its widest unbreakable word, so the track exceeds
// the container's own definite width and every item overflows to the right.
// .appShell{overflow:clip} then cuts it with pageSpill == 0.
//
// Optional MODE=fix injects the mechanism-level cure at runtime (pin the track
// to minmax(0,1fr) and let an over-long word break) to measure the ceiling.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w42"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3234";
const TAG = process.argv[3] || "base";
const MODE = process.env.MODE || "";
const WIDTHS = [320, 390, 768];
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
      s.textContent = "*{content-visibility:visible !important;}";
      document.head.appendChild(s);
    });
    for (const zoom of ZOOMS) {
      const r = await page.evaluate(async ({ route, width, zoom, mode }) => {
        document.documentElement.style.fontSize = (16 * zoom) + "px";
        void document.body.offsetHeight;
        await new Promise((r) => setTimeout(r, 240));
        const desc = (el) => el.tagName + (String(el.className || "") ? "." + String(el.className).slice(0, 44) : "");
        const contentW = (el) => {
          const cs = getComputedStyle(el); const b = el.getBoundingClientRect();
          return b.width - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.paddingLeft) || 0)
                         - (parseFloat(cs.borderRightWidth) || 0) - (parseFloat(cs.paddingRight) || 0);
        };
        const offenders = [];
        for (const el of document.querySelectorAll("body *")) {
          const cs = getComputedStyle(el);
          if (cs.display !== "grid" && cs.display !== "inline-grid") continue;
          if (!el.checkVisibility({ checkVisibilityCSS: true })) continue;
          const tracks = cs.gridTemplateColumns.split(/\s+/).filter(Boolean);
          if (tracks.length !== 1) continue;
          const track = parseFloat(tracks[0]);
          const cw = contentW(el);
          if (!(track > cw + 1)) continue;
          offenders.push({ el, owner: desc(el), track: +track.toFixed(2), content: +cw.toFixed(2),
                           over: +(track - cw).toFixed(2) });
        }
        if (mode === "fix") {
          for (const o of offenders) {
            o.el.style.gridTemplateColumns = "minmax(0, 1fr)";
            o.el.style.overflowWrap = "break-word";
          }
          void document.body.offsetHeight;
          await new Promise((r) => setTimeout(r, 200));
        }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        // count characters past the viewport that no scroller can reach
        const docW = document.documentElement.clientWidth;
        const intentional = (el) => {
          for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
            const cs = getComputedStyle(a);
            if (/visuallyHidden|srOnly/.test(String(a.className || ""))) return true;
            if (cs.visibility === "hidden" || cs.display === "none" || cs.opacity === "0") return true;
            if (/auto|scroll/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + 1) return true;
          }
          return false;
        };
        let lost = 0; const byOwner = {};
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const t = n.textContent || ""; if (!t.trim()) continue;
          const el = n.parentElement;
          if (!el || !el.checkVisibility({ checkVisibilityCSS: true }) || intentional(el)) continue;
          const rng = document.createRange();
          let l = 0;
          for (let i = 0; i < t.length; i++) {
            if (!t[i].trim()) continue;
            rng.setStart(n, i); rng.setEnd(n, i + 1);
            const rb = rng.getBoundingClientRect();
            if (rb.width === 0 && rb.height === 0) continue;
            if (rb.right > docW + 0.5 || rb.left < -0.5) l++;
          }
          if (l) { lost += l; const k = desc(el); byOwner[k] = (byOwner[k] || 0) + l; }
        }
        return { route, width, zoom, offenders: offenders.map(({ el, ...rest }) => rest),
                 offenderCount: offenders.length, lost, byOwner,
                 pageSpill: document.documentElement.scrollWidth - docW };
      }, { route, width, zoom, mode: MODE });
      rows.push(r);
      console.log(`${route.padEnd(14)} ${String(width).padStart(4)} z=${String(zoom).padEnd(4)} grids=${String(r.offenderCount).padStart(3)} lost=${String(r.lost).padStart(5)}` +
        (r.offenderCount ? `  ${r.offenders[0].owner.slice(0,34)} ${r.offenders[0].track}>${r.offenders[0].content}` : ""));
    }
    await page.close();
  }
}
writeFileSync(`${OUT}/census-${TAG}.json`, JSON.stringify({ tag: TAG, mode: MODE, rows }, null, 1));
const bad = rows.filter((x) => x.lost > 0);
console.log(`\nCASES: ${rows.length}; WITH LOSS: ${bad.length}; CHARS LOST: ${bad.reduce((a,x)=>a+x.lost,0)}`);
const gridOwners = {};
for (const r of rows) for (const o of r.offenders) {
  (gridOwners[o.owner] ||= { n: 0, maxOver: 0, ex: null });
  gridOwners[o.owner].n++; gridOwners[o.owner].maxOver = Math.max(gridOwners[o.owner].maxOver, o.over);
  if (!gridOwners[o.owner].ex) gridOwners[o.owner].ex = `${r.route}@${r.width}/z${r.zoom} ${o.track}>${o.content}`;
}
console.log("\n--- single-track grids that overflow their own content box ---");
for (const [k, v] of Object.entries(gridOwners).sort((a, b) => b[1].maxOver - a[1].maxOver).slice(0, 30))
  console.log(`  over<=${String(v.maxOver).padStart(7)}  ${String(v.n).padStart(3)}x  ${k}   ${v.ex}`);
await br.close();
