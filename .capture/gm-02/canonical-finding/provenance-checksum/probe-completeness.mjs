// W38 — which words that a reader sees on screen never reach the sheet?
// Collect the text of every LEAF content block visible on screen, then ask the
// PDF whether it is there. Navigation, headers and footers are hidden on paper
// deliberately, so each block is tagged with the reason it might legitimately be
// absent: inside nav/header/footer, a skip link, or aria-hidden.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w38"; mkdirSync(OUT, { recursive: true });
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
const all = [];
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2400);
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("details")) d.open = true;
    document.querySelectorAll("img[loading=lazy]").forEach((i) => i.loading = "eager");
    window.scrollTo(0, document.body.scrollHeight);
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  const rows = await page.evaluate((route) => {
    const out = [];
    const SEL = "p, li, dd, dt, figcaption, h1, h2, h3, h4, h5, h6, td, th, blockquote, summary, strong, em, a, span, div";
    const seen = new Set();
    for (const el of document.querySelectorAll(SEL)) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      // leaf-ish: no element child that itself carries text
      const hasTextChild = [...el.children].some((c) => (c.textContent || "").trim().length > 0);
      if (hasTextChild) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (text.length < 12) continue;
      if (seen.has(text)) continue;
      seen.add(text);
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const cs = getComputedStyle(el);
      out.push({
        route, text, tag: el.tagName,
        cls: String(el.className || "").slice(0, 60),
        inNav: !!el.closest("nav"), inHeader: !!el.closest("header"),
        inFooter: !!el.closest("footer"),
        ariaHidden: !!el.closest("[aria-hidden=true]"),
        skip: !!el.closest(".skipLink, .visuallyHidden"),
        fontSize: cs.fontSize,
      });
    }
    return out;
  }, route);
  all.push(...rows);
  console.log(`${route.padEnd(14)} leaf blocks ${rows.length}`);
  await page.close();
}
writeFileSync(`${OUT}/leaves.json`, JSON.stringify(all, null, 1));
console.log("TOTAL", all.length);
await br.close();
