// W37 — collect every paragraph that could cross a sheet boundary, with the
// computed orphans/widows AND its parent's display: Chromium does not honour
// orphans/widows inside a grid or flex item, and this journal's paper blocks are
// mostly grids, so the declared rule may be inert exactly where the text lives.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w37"; mkdirSync(OUT, { recursive: true });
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
  const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(500);
  const rows = await page.evaluate((route) => {
    const out = [];
    const chainOf = (el) => {
      const parts = [];
      let n = el;
      for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) {
        const cls = (typeof n.className === "string" ? n.className : "").trim().split(/\s+/).filter(Boolean);
        parts.push(n.tagName.toLowerCase() + (cls.length ? "." + cls[0] : ""));
      }
      return parts.join(" < ");
    };
    for (const el of document.querySelectorAll("p, li, dd, figcaption")) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const text = el.textContent.replace(/\s+/g, " ").trim();
      if (text.length < 80) continue;
      const cs = getComputedStyle(el);
      const par = el.parentElement ? getComputedStyle(el.parentElement) : null;
      const r = el.getBoundingClientRect();
      out.push({ route, text, height: Math.round(r.height), chain: chainOf(el),
                 orphans: cs.orphans, widows: cs.widows, display: cs.display,
                 parentDisplay: par ? par.display : null });
    }
    return out;
  }, route);
  all.push(...rows);
  console.log(`${route.padEnd(14)} paragraphs ${rows.length}`);
  await page.close();
}
writeFileSync(`${OUT}/paragraphs.json`, JSON.stringify(all, null, 1));
console.log("TOTAL", all.length);
await br.close();
