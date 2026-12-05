// W41 — focus ring clipping. Walk the real tab order with the keyboard so
// :focus-visible actually matches, then measure the ring the browser paints
// (outline width + offset, plus any box-shadow spread) and ask whether an
// ancestor with hidden/clip overflow cuts it.
//
// A ring that is half-clipped is a real keyboard defect: the user cannot see
// which control has focus. Page-level checks never see it because the ring is
// not layout — it does not change scrollWidth or scrollHeight.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const TAG = process.argv[3] || "base";
const WIDTHS = [390, 1280];
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"],
  ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const MAXTABS = 90;
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path] of ROUTES) {
  for (const width of WIDTHS) {
    const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(1700);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => { window.scrollTo(0, 0); document.body.focus(); });
    const seen = new Set();
    for (let i = 0; i < MAXTABS; i++) {
      await page.keyboard.press("Tab");
      const r = await page.evaluate(({ route, width, step }) => {
        const el = document.activeElement;
        if (!el || el === document.body || el === document.documentElement) return null;
        const cs = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        if (b.width === 0 && b.height === 0) return null;
        const key = `${el.tagName}|${String(el.className||"")}|${Math.round(b.x)}|${Math.round(b.y + window.scrollY)}`;
        const ow = parseFloat(cs.outlineWidth) || 0;
        const oo = parseFloat(cs.outlineOffset) || 0;
        const hasOutline = cs.outlineStyle !== "none" && ow > 0;
        // box-shadow spread can also draw the ring
        const shadow = cs.boxShadow;
        let spread = 0;
        if (shadow && shadow !== "none") {
          const nums = shadow.match(/-?\d+(\.\d+)?px/g);
          if (nums && nums.length >= 4) spread = Math.max(0, parseFloat(nums[3]));
        }
        // The outline's OUTER edge sits at outline-offset from the border edge
        // and the stroke runs outward from there, so the outward extent is
        // offset + width, floored at zero. A negative offset draws the ring
        // INSIDE the control, where no ancestor can clip it. Treating a -4px
        // inset ring as a 2px outset produced 7 phantom defects.
        const ring = Math.max(hasOutline ? Math.max(0, ow + oo) : 0, spread);
        if (ring <= 0) return { route, width, step, key, tag: el.tagName,
                                cls: String(el.className || "").slice(0, 44), ring: 0,
                                outlineStyle: cs.outlineStyle, clipped: 0, clippers: [] };
        const outer = { left: b.left - ring, top: b.top - ring, right: b.right + ring, bottom: b.bottom + ring };
        const clippers = [];
        let worst = 0;
        for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
          const pc = getComputedStyle(p);
          if (!/hidden|clip/.test(pc.overflowX + " " + pc.overflowY)) continue;
          const pb = p.getBoundingClientRect();
          const cutL = Math.max(0, pb.left - outer.left);
          const cutT = Math.max(0, pb.top - outer.top);
          const cutR = Math.max(0, outer.right - pb.right);
          const cutB = Math.max(0, outer.bottom - pb.bottom);
          const cut = Math.max(cutL, cutT, cutR, cutB);
          if (cut > 0.5) {
            clippers.push({ cls: String(p.className || "").slice(0, 40) || p.tagName,
                            overflow: pc.overflowX + "/" + pc.overflowY,
                            cut: +cut.toFixed(2), sides: { l: +cutL.toFixed(2), t: +cutT.toFixed(2), r: +cutR.toFixed(2), b: +cutB.toFixed(2) } });
            worst = Math.max(worst, cut);
          }
        }
        return { route, width, step, key, tag: el.tagName, cls: String(el.className || "").slice(0, 44),
                 text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40),
                 ring: +ring.toFixed(2), outlineWidth: ow, outlineOffset: oo,
                 outlineStyle: cs.outlineStyle, boxShadow: shadow.slice(0, 60),
                 clipped: +worst.toFixed(2), clippers };
      }, { route, width, step: i });
      if (!r) continue;
      if (seen.has(r.key)) break;
      seen.add(r.key);
      rows.push(r);
    }
    const mine = rows.filter((x) => x.route === route && x.width === width);
    const bad = mine.filter((x) => x.clipped > 0.5);
    console.log(`${route.padEnd(14)} ${String(width).padStart(4)} tabstops=${String(mine.length).padStart(3)} rings=${String(mine.filter(x=>x.ring>0).length).padStart(3)} clipped=${String(bad.length).padStart(3)}` +
      (bad.length ? `  worst=${Math.max(...bad.map(x=>x.clipped)).toFixed(2)}px on ${bad[0].cls || bad[0].tag}` : ""));
    await page.close();
  }
}
writeFileSync(`${OUT}/focus-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const bad = rows.filter((x) => x.clipped > 0.5);
console.log(`\nTAB STOPS: ${rows.length}; WITH A RING: ${rows.filter(x=>x.ring>0).length}; CLIPPED RINGS: ${bad.length}`);
const by = {};
for (const b of bad) { const k = `${b.tag}.${b.cls}`; (by[k] ||= []).push(`${b.route}@${b.width}:${b.clipped}`); }
for (const [k, v] of Object.entries(by).sort((a, b) => b[1].length - a[1].length).slice(0, 20))
  console.log(`  ${String(v.length).padStart(3)}  ${k}  ${v.slice(0, 4).join(" ")}`);
await br.close();
