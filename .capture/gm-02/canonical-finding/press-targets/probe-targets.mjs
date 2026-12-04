// РЕД.105 probe: can a finger actually land on the control?
// usage: node w33-targets.mjs PORT TAG [WIDTH]
//
// The box an element paints is not the area a pointer can reach. This probe asks
// the document, point by point, which element a press at that point would reach,
// and reports the contiguous hit run through the target's own centre. WCAG 2.5.8
// asks for 24x24 CSS px, or for enough spacing that a 24 px circle around the
// centre touches no other target. Links inside a sentence are exempt.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "/tmp/w33";
mkdirSync(OUT, { recursive: true });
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
      const SEL = 'a[href], button, summary, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';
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
      const targets = [...document.querySelectorAll(SEL)].filter(vis);
      const out = [];
      for (const el of targets) {
        el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
        if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) continue;
        const centreHit = owns(el, document.elementFromPoint(cx, cy));
        // contiguous run of points that reach this target, through its centre
        const run = (dx, dy) => {
          let n = 0;
          for (let k = 1; k <= 40; k++) {
            const x = cx + dx * k, y = cy + dy * k;
            if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) break;
            if (!owns(el, document.elementFromPoint(x, y))) break;
            n = k;
          }
          return n;
        };
        const hitW = centreHit ? run(-1, 0) + run(1, 0) + 1 : 0;
        const hitH = centreHit ? run(0, -1) + run(0, 1) + 1 : 0;
        const s = getComputedStyle(el);
        // inline exception: a link that sits inside running text
        const parent = el.parentElement;
        const inline = s.display === "inline" && parent &&
          (parent.textContent || "").replace(/\s+/g, " ").trim().length >
          (el.textContent || "").replace(/\s+/g, " ").trim().length + 8;
        out.push({
          chain: chain(el), text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60),
          tag: el.tagName.toLowerCase(), display: s.display, position: s.position,
          box: [Math.round(r.width), Math.round(r.height)],
          hit: [hitW, hitH], centreHit, inline,
          padding: s.padding, minHeight: s.minHeight, minWidth: s.minWidth,
          href: el.getAttribute("href") || null,
          aria: el.getAttribute("aria-label") || null,
        });
      }
      return out;
    });
    const small = rows.filter((r) => !r.inline && (r.hit[0] < 24 || r.hit[1] < 24));
    const dead = rows.filter((r) => !r.centreHit);
    for (const r of rows) { r.route = name; r.width = width; r.status = res.status(); }
    all.push(...rows);
    console.log(`${String(width).padStart(4)} ${name.padEnd(14)} targets ${String(rows.length).padStart(3)}  under24 ${String(small.length).padStart(3)}  unreachable ${String(dead.length).padStart(2)}`);
    await page.close();
  }
}
writeFileSync(`${OUT}/targets-${tag}.json`, JSON.stringify(all, null, 1));
const small = all.filter((r) => !r.inline && (r.hit[0] < 24 || r.hit[1] < 24));
const dead = all.filter((r) => !r.centreHit);
console.log(`TOTAL targets ${all.length}  under24 ${small.length}  unreachable ${dead.length}`);
const byChain = new Map();
for (const r of small) byChain.set(r.chain, (byChain.get(r.chain) || 0) + 1);
console.log("--- under 24 by selector ---");
for (const [k, v] of [...byChain].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(String(v).padStart(4), k);
await browser.close();
