// РЕД.105 probe: how much of a control's own box is dead to a press?
// usage: node w33-dead.mjs PORT TAG [WIDTH]
//
// A press lands on a point. An inline control that wraps onto two lines paints a
// bounding box that its own fragments do not fill: the gap between the lines and
// the empty tail beside the shorter line belong to the parent, not to the link.
// This probe samples the control's own box on a 2 px grid and asks the document,
// point by point, whether a press there would reach the control.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "/tmp/w33"; mkdirSync(OUT, { recursive: true });
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"], ["home", "/"],
  ["films", "/films"], ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const [port, tag, w] = process.argv.slice(2);
const widths = w ? [Number(w)] : [390, 768, 1440];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const width of widths) {
  for (const [name, path] of ROUTES) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const res = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    const rows = await page.evaluate(() => {
      const SEL = 'a[href], button, summary, input, select, textarea, [role="button"]';
      const vis = (el) => el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
      const chain = (el) => {
        const out = [];
        for (let n = el; n && n !== document.body; n = n.parentElement) {
          out.push(n.tagName.toLowerCase() + (n.className ? "." + String(n.className).trim().split(/\s+/).slice(0, 2).join(".") : ""));
          if (out.length >= 4) break;
        }
        return out.join(" < ");
      };
      const owns = (el, hit) => !!hit && (hit === el || el.contains(hit));
      const out = [];
      for (const el of document.querySelectorAll(SEL)) {
        if (!vis(el)) continue;
        el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        if (r.top < 0 || r.bottom > innerHeight) continue;
        const s = getComputedStyle(el);
        const frags = [...el.getClientRects()].map((f) => [Math.round(f.left), Math.round(f.top), Math.round(f.width), Math.round(f.height)]);
        let dead = 0, total = 0, centreDead = false;
        const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
        centreDead = !owns(el, document.elementFromPoint(cx, cy));
        const stepX = Math.max(2, Math.ceil(r.width / 24)), stepY = Math.max(2, Math.ceil(r.height / 24));
        for (let y = r.top + 1; y < r.bottom - 1; y += stepY) {
          for (let x = r.left + 1; x < r.right - 1; x += stepX) {
            if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
            total++;
            if (!owns(el, document.elementFromPoint(Math.round(x), Math.round(y)))) dead++;
          }
        }
        if (!total) continue;
        // inline-level control inside running text: WCAG's inline exception
        const parent = el.parentElement;
        const own = (el.textContent || "").replace(/\s+/g, " ").trim();
        const inlineLevel = s.display.startsWith("inline");
        // In a sentence means: the parent carries its own text beside the control.
        // A standalone action line has only whitespace around it.
        const inSentence = inlineLevel &&
          [...(parent?.childNodes || [])].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
        // press height: the contiguous vertical run through the centre that reaches it
        const ownsCentre = owns(el, document.elementFromPoint(cx, cy));
        const runY = (dy) => { let n = 0; for (let k = 1; k <= 40; k++) { const y = cy + dy * k;
          if (y < 0 || y > innerHeight || !owns(el, document.elementFromPoint(cx, y))) break; n = k; } return n; };
        const pressH = ownsCentre ? runY(-1) + runY(1) + 1 : 0;
        // the band between the first and the last line fragment of a wrapped control
        const rects = [...el.getClientRects()];
        let bandDead = null, bandSamples = 0;
        const tops = [...new Set(rects.map((f) => Math.round(f.top)))].sort((a, b) => a - b);
        if (tops.length > 1) {
          const firstBottom = Math.max(...rects.filter((f) => Math.round(f.top) === tops[0]).map((f) => f.bottom));
          const lastTop = Math.min(...rects.filter((f) => Math.round(f.top) === tops[tops.length - 1]).map((f) => f.top));
          if (lastTop > firstBottom) {
            let deadBand = 0;
            for (let y = firstBottom + 0.5; y < lastTop; y += 1)
              for (let x = r.left + 1; x < r.right - 1; x += 4) {
                bandSamples++;
                if (!owns(el, document.elementFromPoint(Math.round(x), Math.round(y)))) deadBand++;
              }
            if (bandSamples) bandDead = Math.round((deadBand / bandSamples) * 1000) / 10;
          }
        }
        out.push({
          chain: chain(el), text: own.slice(0, 56), display: s.display,
          box: [Math.round(r.width), Math.round(r.height)], fragments: frags.length,
          deadPct: Math.round((dead / total) * 1000) / 10, samples: total, centreDead,
          pressH, bandDead, bandSamples,
          inSentence, lineHeight: s.lineHeight, fontSize: s.fontSize, padding: s.padding,
          href: el.getAttribute("href") || null,
        });
      }
      return out;
    });
    for (const r of rows) { r.route = name; r.width = width; r.status = res.status(); }
    all.push(...rows);
    const bad = rows.filter((r) => r.deadPct >= 5);
    const centre = rows.filter((r) => r.centreDead);
    console.log(`${String(width).padStart(4)} ${name.padEnd(14)} status ${res.status()} targets ${String(rows.length).padStart(3)}  dead>=5% ${String(bad.length).padStart(3)}  deadCentre ${String(centre.length).padStart(3)}`);
    await page.close();
  }
}
writeFileSync(`${OUT}/dead-${tag}-${widths.join("_")}.json`, JSON.stringify(all, null, 1));
const bad = all.filter((r) => r.deadPct >= 5);
console.log(`TOTAL targets ${all.length}  dead>=5% ${bad.length}  deadCentre ${all.filter((r) => r.centreDead).length}`);
const by = new Map();
for (const r of bad) by.set(r.chain, (by.get(r.chain) || 0) + 1);
for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(String(v).padStart(4), k);
await browser.close();
