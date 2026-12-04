// РЕД.108 — screen invariance, measured deterministically.
// Screenshots are not reproducible on this journal: lazy images and scroll
// reveals make A/A differ from itself on 6 of 15 pairs, so an A/B pixel diff
// cannot attribute a change to the carrier. Geometry is deterministic. This
// censuses EVERY element's box and computed break properties under screen media,
// with the carrier's rules present and then deleted from the same CSSOM.
// A/A first, then A/B. Also proves the rules are inert on screen by construction.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const CASES = [
  ["making", "/films/the-truman-show/making"],
  ["truman", "/films/the-truman-show"],
  ["fast", "/films/the-fast-and-the-furious"],
  ["methodology", "/methodology"],
  ["home", "/"],
];
const WIDTHS = [390, 768, 1440];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });

const CENSUS = () => {
  const out = [];
  for (const el of document.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    out.push([
      el.tagName, el.className && el.className.baseVal !== undefined ? el.className.baseVal : String(el.className || ""),
      Math.round(r.x * 100) / 100, Math.round(r.y * 100) / 100,
      Math.round(r.width * 100) / 100, Math.round(r.height * 100) / 100,
      cs.display, cs.breakInside, cs.breakBefore, cs.breakAfter,
    ].join("|"));
  }
  return { boxes: out, height: document.documentElement.scrollHeight, media: matchMedia("print").matches };
};

const report = [];
for (const width of WIDTHS) {
  for (const [name, path] of CASES) {
    const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      // Freeze the page: no lazy reveal, no animation, no smooth scroll.
      const s = document.createElement("style");
      s.textContent = "*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}";
      document.head.appendChild(s);
      document.querySelectorAll("img[loading=lazy]").forEach((i) => i.loading = "eager");
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1200);
    const a1 = await page.evaluate(CENSUS);
    const a2 = await page.evaluate(CENSUS);
    const removed = await page.evaluate(() => {
      const hits = [];
      const walk = (list, cond) => {
        for (const r of [...list]) {
          if (r.type === CSSRule.MEDIA_RULE) { walk(r.cssRules, r.conditionText); continue; }
          if (r.type !== CSSRule.STYLE_RULE) continue;
          if (!r.cssText.includes("break-inside")) continue;
          if (!/productionParagraphClaims|filmSourceList/.test(r.selectorText)) continue;
          const parent = r.parentRule || r.parentStyleSheet;
          hits.push({ cond, sel: r.selectorText.slice(0, 90), body: r.style.cssText });
          parent.deleteRule([...parent.cssRules].indexOf(r));
        }
      };
      for (const ss of document.styleSheets) { try { walk(ss.cssRules, "(top)"); } catch {} }
      return hits;
    });
    await page.waitForTimeout(800);
    const b = await page.evaluate(CENSUS);
    const eq = (x, y) => x.height === y.height && x.boxes.length === y.boxes.length &&
      x.boxes.every((v, i) => v === y.boxes[i]);
    const aa = eq(a1, a2), ab = eq(a1, b);
    let firstDiff = null;
    if (!ab) for (let i = 0; i < Math.min(a1.boxes.length, b.boxes.length); i++)
      if (a1.boxes[i] !== b.boxes[i]) { firstDiff = { i, a: a1.boxes[i], b: b.boxes[i] }; break; }
    report.push({ width, name, aa, ab, el: a1.boxes.length, height: a1.height, printMatches: a1.media, removed, firstDiff });
    console.log(`${width} ${name.padEnd(12)} A/A ${aa ? "same" : "DIFF"}  A/B ${ab ? "same" : "DIFF"}  el=${a1.boxes.length} removed=${removed.length} printMQ=${a1.media}`);
    if (firstDiff) console.log("   first diff:", JSON.stringify(firstDiff));
    await page.close();
  }
}
writeFileSync("/tmp/w36/screen-geom.json", JSON.stringify(report, null, 1));
console.log(`\npairs ${report.length}  A/A failures ${report.filter((r) => !r.aa).length}  A/B failures ${report.filter((r) => !r.ab).length}`);
console.log("rules found under media:", JSON.stringify(report[0].removed, null, 1));
await br.close();
