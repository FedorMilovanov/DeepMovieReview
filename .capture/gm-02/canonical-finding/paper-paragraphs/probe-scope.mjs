// W37 — why is the declared `orphans:3; widows:3` not in force?
// Two grammars declare it:
//   paper.css    html body:not(:has(.articleShell)) .appShell :where(p, li, dd, td, th)
//   reading.css  .articleShell :where(p, li, dd, td, th, figcaption)
// A page that CONTAINS an .articleShell somewhere disables the first, while any
// paragraph OUTSIDE that shell is not reached by the second. Such a paragraph is
// covered by neither and falls back to the UA default of 2.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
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
const out = [];
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(1800);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(600);
  const r = await page.evaluate((route) => {
    const shells = document.querySelectorAll(".articleShell").length;
    const bodyBlocks = document.body.matches(":not(:has(.articleShell))");
    const buckets = {};
    let uncovered = 0, covered = 0, samples = [];
    for (const el of document.querySelectorAll("p, li, dd, td, th, figcaption")) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const cs = getComputedStyle(el);
      const key = `${cs.orphans}/${cs.widows}`;
      buckets[key] = (buckets[key] || 0) + 1;
      const inShell = !!el.closest(".articleShell");
      if (cs.orphans === "2") {
        uncovered++;
        if (samples.length < 4) {
          const cls = (typeof el.className === "string" ? el.className : "").trim();
          samples.push({ tag: el.tagName, cls, inShell,
                         parent: el.parentElement ? el.parentElement.className : "",
                         text: el.textContent.replace(/\s+/g, " ").trim().slice(0, 55) });
        }
      } else covered++;
    }
    return { route, articleShells: shells, bodyNotHasApplies: bodyBlocks,
             buckets, uncovered, covered, samples };
  }, route);
  out.push(r);
  console.log(`${route.padEnd(14)} shells=${r.articleShells} notHas=${r.bodyNotHasApplies} ` +
              `buckets=${JSON.stringify(r.buckets)} uncovered=${r.uncovered}`);
  await page.close();
}
writeFileSync("/tmp/w37/scope-settled.json", JSON.stringify(out, null, 1));
console.log("\nTOTAL uncovered", out.reduce((a, b) => a + b.uncovered, 0),
            "covered", out.reduce((a, b) => a + b.covered, 0));
console.log("\nsamples (making):", JSON.stringify(out.find((r) => r.route === "making").samples, null, 1));
await br.close();
