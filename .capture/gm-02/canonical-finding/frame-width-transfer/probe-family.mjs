// W40 / РЕД.112 — census of the aspect-ratio + min-height family.
// home/hero.css already documents this exact defect and its fix for
// .livingFrame: "aspect-ratio + a definite min-height otherwise transfers into
// a ~598px min-content/used width that overflows narrow tracks (silently
// clipped by .appShell)". Find every box on every route that still transfers,
// by measuring the used width against its containing block.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w40"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const TAG = process.argv[3] || "base";
const EXTRA = process.argv[4] || "";
const WIDTHS = [320, 360, 390, 480, 560, 720, 721, 768, 800, 1024, 1440];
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
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
    });
    if (EXTRA) await page.addStyleTag({ content: EXTRA });
    await page.waitForTimeout(700);
    const r = await page.evaluate(({ route, width }) => {
      const docW = document.documentElement.clientWidth;
      const out = [];
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el);
        if (cs.aspectRatio === "auto" || cs.aspectRatio === "") continue;
        const mh = parseFloat(cs.minHeight);
        if (!mh || mh <= 0) continue;
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const b = el.getBoundingClientRect();
        const par = el.parentElement;
        if (!par) continue;
        const pb = par.getBoundingClientRect();
        const pcs = getComputedStyle(par);
        const inner = pb.width - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight);
        const over = b.width - inner;
        out.push({ route, width, tag: el.tagName, cls: String(el.className || "").slice(0, 52),
                   w: +b.width.toFixed(1), h: +b.height.toFixed(1),
                   ar: cs.aspectRatio, minH: cs.minHeight, cssWidth: cs.width,
                   parentInner: +inner.toFixed(1), overParent: +over.toFixed(1),
                   overViewport: +(b.right - docW).toFixed(1),
                   transfers: over > 1 });
      }
      return out;
    }, { route, width });
    rows.push(...r);
    await page.close();
  }
  const mine = rows.filter((x) => x.route === route);
  const bad = mine.filter((x) => x.transfers);
  console.log(`${route.padEnd(14)} frames=${String(mine.length).padStart(3)} transferring=${String(bad.length).padStart(3)}` +
    (bad.length ? `  e.g. ${bad[0].cls}@${bad[0].width} w=${bad[0].w} parent=${bad[0].parentInner} over=${bad[0].overParent}` : ""));
}
writeFileSync(`${OUT}/family-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const bad = rows.filter((x) => x.transfers);
console.log(`\nTOTAL frames measured: ${rows.length}; TRANSFERRING (overflow parent): ${bad.length}`);
const by = {};
for (const b of bad) { const k = `${b.route} ${b.cls}`; (by[k] ||= []).push(b.width); }
for (const [k, ws] of Object.entries(by).sort()) console.log(`  ${k}: widths ${ws.join(",")}`);
await br.close();
