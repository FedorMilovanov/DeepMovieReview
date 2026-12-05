// W41 — vertical clipping census on screen.
// W39 walked print containers, W40 walked horizontal overflow. The mirror case
// has not been measured: a box with a fixed height (or max-height) and
// overflow:hidden/clip whose CONTENT is taller. There is no scrollbar, so the
// tail of the text is simply gone.
//
// For every such box, count the characters that fall outside the padding box
// vertically, and classify what explains them:
//   - overflow auto/scroll  => reachable, not loss
//   - .visuallyHidden       => intentional
//   - no text               => decorative
//   - nothing               => candidate real loss
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const TAG = process.argv[3] || "base";
const WIDTHS = [320, 390, 768, 1024, 1440];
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
    await page.evaluate((z) => {
      window.__dmrZoom = z;
      for (const d of document.querySelectorAll("details")) d.open = true;
      const Z = Number(window.__dmrZoom || 1);
      if (Z !== 1) {
        const base = parseFloat(getComputedStyle(document.documentElement).fontSize);
        document.documentElement.style.fontSize = (base * Z) + "px";
        void document.body.offsetHeight;
      }
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
    }, Number(process.env.ZOOM || 1));
    await page.waitForTimeout(700);
    const r = await page.evaluate(({ route, width }) => {
      const out = [];
      const ownText = (el) => {
        let s = "";
        for (const n of el.childNodes) if (n.nodeType === 3) s += n.nodeValue;
        return s.replace(/\s+/g, " ").trim();
      };
      for (const el of document.querySelectorAll("body *")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const cs = getComputedStyle(el);
        const ovf = cs.overflowY;
        const hides = ovf === "hidden" || ovf === "clip";
        const scrolls = ovf === "auto" || ovf === "scroll";
        if (!hides && !scrolls) continue;
        const over = el.scrollHeight - el.clientHeight;
        if (over <= 1) continue;
        const b = el.getBoundingClientRect();
        if (b.height === 0) continue;
        const cls = String(el.className || "");
        const hidden = /visuallyHidden|srOnly/.test(cls) || cs.clipPath.includes("inset(50%)");
        // count characters of DESCENDANT text that fall below the padding box
        const bottom = b.top + el.clientTop + el.clientHeight;
        const top = b.top + el.clientTop;
        let lost = 0, kept = 0, lostText = "";
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const rg = document.createRange();
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const txt = n.nodeValue;
          if (!txt.trim()) continue;
          const par = n.parentElement;
          if (par && !par.checkVisibility({ checkVisibilityCSS: true })) continue;
          // The text's OWN ancestry must be checked, not just the clipping box.
          // A .visuallyHidden descendant is intentionally invisible; counting it
          // as loss is the same trap as W39's print census.
          let intentional = false;
          for (let a = par; a && a !== el.parentElement; a = a.parentElement) {
            const ac = getComputedStyle(a);
            const acls = String(a.className || "");
            const ab = a.getBoundingClientRect();
            if (/visuallyHidden|srOnly/.test(acls) || ac.clipPath.includes("inset(50%)") ||
                (ab.width <= 1 && ab.height <= 1) || ac.visibility === "hidden" ||
                ac.display === "none" || ac.opacity === "0") { intentional = true; break; }
          }
          if (intentional) continue;
          for (let i = 0; i < txt.length; i++) {
            if (!txt[i].trim()) continue;
            rg.setStart(n, i); rg.setEnd(n, i + 1);
            const rb = rg.getBoundingClientRect();
            if (rb.width === 0 && rb.height === 0) continue;
            if (rb.bottom > bottom + 0.5 || rb.top < top - 0.5) { lost++; if (lostText.length < 70) lostText += txt[i]; }
            else kept++;
          }
        }
        out.push({ route, width, tag: el.tagName, cls: cls.slice(0, 52),
                   overflowY: ovf, height: cs.height, maxHeight: cs.maxHeight,
                   scrollH: el.scrollHeight, clientH: el.clientHeight, over,
                   boxTop: +b.top.toFixed(1), boxH: +b.height.toFixed(1),
                   hidden, scrolls, lost, kept, lostText,
                   ownText: ownText(el).slice(0, 50) });
      }
      return out;
    }, { route, width });
    rows.push(...r);
    const real = r.filter((x) => !x.scrolls && !x.hidden && x.lost > 0);
    console.log(`${route.padEnd(14)} ${String(width).padStart(4)} clipping-boxes=${String(r.length).padStart(3)} with-lost-text=${String(real.length).padStart(3)}` +
      (real.length ? `  e.g. ${real[0].cls || real[0].tag} lost=${real[0].lost}` : ""));
    await page.close();
  }
}
writeFileSync(`${OUT}/vclip-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const cand = rows.filter((x) => !x.scrolls && !x.hidden && x.lost > 0);
console.log(`\nTOTAL clipping boxes: ${rows.length}`);
console.log(`CANDIDATES (hidden overflow, not a scroller, not visuallyHidden, text lost): ${cand.length}`);
const by = {};
for (const c of cand) { const k = `${c.tag}.${c.cls}`; (by[k] ||= []).push(`${c.route}@${c.width}:${c.lost}`); }
for (const [k, v] of Object.entries(by).sort((a, b) => b[1].length - a[1].length).slice(0, 20))
  console.log(`  ${String(v.length).padStart(4)}  ${k}  ${v.slice(0, 5).join(" ")}`);
await br.close();
