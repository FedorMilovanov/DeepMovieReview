// W39 / РЕД.111 — screen A/B. The change is a render condition, so on screen it
// must remove exactly the empty list (rule + margin) and nothing else.
// Fingerprint per-element geometry, not a bbox hash: for every visible element
// record tag, class, text and rounded rect, then diff the two corpora.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w39"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const TAG = process.argv[3] || "fixed";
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
const cases = [];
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
        if (cs.transitionProperty !== "all" && cs.transitionDuration !== "0s") el.style.transition = "none";
      }
    });
    await page.waitForTimeout(700);
    const r = await page.evaluate(({ route, width }) => {
      const els = [];
      let clipped = 0, spill = 0;
      const docW = document.documentElement.clientWidth;
      for (const el of document.querySelectorAll("body *")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 && b.height === 0) continue;
        if (b.right > docW + 1) spill++;
        const cs = getComputedStyle(el);
        if ((cs.overflowX === "hidden" || cs.overflowX === "clip") && el.scrollWidth > el.clientWidth + 1) clipped++;
        els.push([el.tagName, String(el.className || "").slice(0, 40),
                  Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height),
                  (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 24)].join("|"));
      }
      const ol = document.querySelector('ol[class*="filmSourceList"]');
      const sec = document.querySelector('section[class*="filmSourcesMethod"]');
      return { route, width, els, clipped, spill,
               docH: document.documentElement.scrollHeight,
               listPresent: !!ol, listItems: ol ? ol.children.length : null,
               listH: ol ? +ol.getBoundingClientRect().height.toFixed(1) : null,
               sectionH: sec ? +sec.getBoundingClientRect().height.toFixed(1) : null,
               dangling: !!ol && ol.children.length === 0 &&
                         parseFloat(getComputedStyle(ol).borderTopWidth) > 0 };
    }, { route, width });
    cases.push(r);
    console.log(`${route.padEnd(14)} ${String(width).padStart(4)} els=${String(r.els.length).padStart(4)} docH=${String(r.docH).padStart(6)} list=${r.listPresent ? r.listItems + "it" : "absent"} dangling=${r.dangling} clip=${r.clipped} spill=${r.spill}`);
    await page.close();
  }
}
writeFileSync(`${OUT}/screen-${TAG}.json`, JSON.stringify({ tag: TAG, cases }, null, 1));
console.log(`\n${TAG}: ${cases.length} cases, dangling=${cases.filter((c) => c.dangling).length}`);
await br.close();
