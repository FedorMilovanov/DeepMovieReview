// W38 — full 14-route print run for a candidate carrier, with the long-token
// census taken in the SAME pass so the DOM inventory and the PDF describe one
// pagination. Tokens are collected from the DOM (what the reader is owed) and
// then looked for in the PDF (what the sheet actually delivers).
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w38"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3225";
const TAG = process.argv[3];
const CSS = process.argv[4] ? readFileSync(process.argv[4], "utf8") : "";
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
const tokens = [];
const paragraphs = [];
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  if (CSS) await page.addStyleTag({ content: CSS });
  await page.waitForTimeout(1600);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(400);
  const rows = await page.evaluate((route) => {
    const out = { tokens: [], paragraphs: [] };
    const chainOf = (el) => {
      const parts = [];
      let n = el;
      for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) {
        const cls = (typeof n.className === "string" ? n.className : "").trim().split(/\s+/).filter(Boolean);
        parts.push(n.tagName.toLowerCase() + (cls.length ? "." + cls[0] : ""));
      }
      return parts.join(" < ");
    };
    const SEL = "p, li, dd, dt, td, th, figcaption, strong, em, span, a, h1, h2, h3, h4, summary, blockquote, div";
    for (const el of document.querySelectorAll(SEL)) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const hasTextChild = [...el.children].some((c) => (c.textContent || "").trim().length > 0);
      if (hasTextChild) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!text) continue;
      // a token: a run of non-space characters long enough that a narrow column
      // cannot hold it. 28 chars is well under the 64-char checksum.
      for (const m of text.matchAll(/\S{28,}/g)) {
        out.tokens.push({ route, token: m[0], len: m[0].length, tag: el.tagName,
                          chain: chainOf(el), context: text.slice(0, 60) });
      }
    }
    for (const el of document.querySelectorAll("p, li, dd, figcaption")) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const text = el.textContent.replace(/\s+/g, " ").trim();
      if (text.length < 80) continue;
      const cs = getComputedStyle(el);
      out.paragraphs.push({ route, text, height: Math.round(el.getBoundingClientRect().height),
                            chain: chainOf(el), orphans: cs.orphans, widows: cs.widows,
                            breakInside: cs.breakInside });
    }
    return out;
  }, route);
  tokens.push(...rows.tokens);
  paragraphs.push(...rows.paragraphs);
  await page.pdf({ path: `${OUT}/pdf/${TAG}-${route}.pdf`, format: "A4", printBackground: false });
  await page.close();
  process.stdout.write(`${route} `);
}
writeFileSync(`${OUT}/tokens-${TAG}.json`, JSON.stringify(tokens, null, 1));
writeFileSync(`${OUT}/paragraphs-${TAG}.json`, JSON.stringify(paragraphs, null, 1));
console.log(`\n${TAG}: tokens ${tokens.length}, paragraphs ${paragraphs.length}`);
await br.close();
