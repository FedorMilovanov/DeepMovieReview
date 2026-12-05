// W40 — screen horizontal overflow census.
// `.appShell{overflow:clip}` (shell/header.css:20) means an element wider than
// the viewport loses its tail with no scrollbar and no page-level spill signal:
// document.scrollWidth stays equal to clientWidth. Page checks therefore report
// clean while ink is gone.
//
// For every visible element that carries its own text and extends past the
// viewport, record the geometry and walk ancestors to find what explains it:
//   - a scroll container (overflow auto/scroll) => reachable by scrolling, not loss
//   - .visuallyHidden / clip-path inset(50%)     => intentional
//   - a decorative element with no text          => not reading content
//   - nothing                                    => candidate real loss
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w40"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const TAG = process.argv[3] || "base";
const WIDTHS = [320, 360, 390, 414, 768, 1024, 1440];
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
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
    });
    await page.waitForTimeout(700);
    const r = await page.evaluate(({ route, width }) => {
      const docW = document.documentElement.clientWidth;
      const out = [];
      const ownText = (el) => {
        let s = "";
        for (const n of el.childNodes) if (n.nodeType === 3) s += n.nodeValue;
        return s.replace(/\s+/g, " ").trim();
      };
      for (const el of document.querySelectorAll("body *")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        const over = b.right - docW;
        const under = -b.x;
        if (over <= 1 && under <= 1) continue;
        const cs = getComputedStyle(el);
        // what explains it?
        let scroller = null, clipper = null, hidden = false;
        for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
          const pc = getComputedStyle(p);
          const cls = String(p.className || "");
          if (/visuallyHidden|srOnly/.test(cls) || pc.clipPath.includes("inset(50%)") ||
              (b.width <= 1 && b.height <= 1)) hidden = true;
          if (!scroller && /auto|scroll/.test(pc.overflowX)) scroller = cls.slice(0, 44) || p.tagName;
          if (!clipper && /hidden|clip/.test(pc.overflowX)) clipper = cls.slice(0, 44) || p.tagName;
        }
        const txt = ownText(el);
        out.push({
          route, width, tag: el.tagName, cls: String(el.className || "").slice(0, 48),
          x: +b.x.toFixed(1), right: +b.right.toFixed(1), w: +b.width.toFixed(1),
          docW, over: +over.toFixed(1), under: +under.toFixed(1),
          text: txt.slice(0, 70), textLen: txt.length,
          scroller, clipper, hidden,
          overflowX: cs.overflowX, whiteSpace: cs.whiteSpace,
          scrollW: el.scrollWidth, clientW: el.clientWidth,
        });
      }
      return { rows: out, docW, scrollW: document.documentElement.scrollWidth,
               pageSpill: document.documentElement.scrollWidth - docW };
    }, { route, width });
    rows.push(...r.rows);
    const real = r.rows.filter((x) => !x.scroller && !x.hidden && x.textLen > 0);
    console.log(`${route.padEnd(14)} ${String(width).padStart(4)} past=${String(r.rows.length).padStart(3)} unexplained-with-text=${String(real.length).padStart(3)} pageSpill=${r.pageSpill}`);
    await page.close();
  }
}
writeFileSync(`${OUT}/spill-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const cand = rows.filter((x) => !x.scroller && !x.hidden && x.textLen > 0);
console.log(`\nTOTAL past-viewport elements: ${rows.length}`);
console.log(`CANDIDATES (no scroller, not hidden, carries text): ${cand.length}`);
const by = {};
for (const c of cand) { const k = `${c.tag}.${c.cls}`; by[k] = (by[k] || 0) + 1; }
for (const [k, n] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${String(n).padStart(4)}  ${k}`);
await br.close();
