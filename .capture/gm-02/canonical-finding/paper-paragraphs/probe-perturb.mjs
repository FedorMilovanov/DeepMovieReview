// W37 — full 14-route run for the finalist carriers, with the paragraph census
// taken in the SAME pass so the locator and the PDF describe one pagination.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w37"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3225";
const TAG = process.argv[3];
const CSS = process.argv[4] ? readFileSync(process.argv[4], "utf8") : "";
const SHIFT = Number(process.argv[5] || 0);
const ROUTES = [["making", "/films/the-truman-show/making"], ["truman", "/films/the-truman-show"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
const sheets = {};
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  if (CSS) await page.addStyleTag({ content: CSS });
  if (SHIFT > 0) await page.evaluate((h) => {
    const d = document.createElement("div");
    d.style.cssText = "height:" + h + "mm;font-size:0;line-height:0";
    document.body.insertBefore(d, document.body.firstChild);
  }, SHIFT);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(400);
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
      out.push({ route, text, height: Math.round(el.getBoundingClientRect().height),
                 chain: chainOf(el), orphans: cs.orphans, widows: cs.widows,
                 display: cs.display, breakInside: cs.breakInside });
    }
    return out;
  }, route);
  all.push(...rows);
  await page.pdf({ path: `${OUT}/pdf/${TAG}-${route}.pdf`, format: "A4", printBackground: false });
  await page.close();
  process.stdout.write(`${route} `);
}
writeFileSync(`${OUT}/paragraphs-${TAG}.json`, JSON.stringify(all, null, 1));
console.log(`\n${TAG}: paragraphs ${all.length}`);
await br.close();
