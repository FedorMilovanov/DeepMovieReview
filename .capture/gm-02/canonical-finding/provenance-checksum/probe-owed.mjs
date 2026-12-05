// W38 — the debt side of the token audit: every long token the DOM owes the
// reader, each OCCURRENCE separately, with the 48 characters that precede it in
// its own element as an anchor. Two copies of one checksum are two debts.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w38";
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
const out = {};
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
  out[route] = await page.evaluate((route) => {
    const rows = [];
    const SEL = "p, li, dd, dt, td, th, figcaption, strong, em, span, a, h1, h2, h3, h4, summary, blockquote, div";
    for (const el of document.querySelectorAll(SEL)) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      if ([...el.children].some((c) => (c.textContent || "").trim().length > 0)) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!text) continue;
      const cs = getComputedStyle(el);
      for (const m of text.matchAll(/\S{28,}/g)) {
        const chain = [];
        let n = el;
        for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) {
          const cls = (typeof n.className === "string" ? n.className : "").trim().split(/\s+/).filter(Boolean);
          chain.push(n.tagName.toLowerCase() + (cls.length ? "." + cls[0] : ""));
        }
        rows.push({ route, token: m[0], len: m[0].length,
                    anchor: text.slice(Math.max(0, m.index - 48), m.index).replace(/\s+/g, ""),
                    tag: el.tagName, chain: chain.join(" < "),
                    overflowWrap: cs.overflowWrap, wordBreak: cs.wordBreak,
                    clientW: el.clientWidth, scrollW: el.scrollWidth,
                    context: text.slice(0, 70) });
      }
    }
    return rows;
  }, route);
  await page.close();
  process.stdout.write(`${route}:${out[route].length} `);
}
writeFileSync(`${OUT}/owed-${TAG}.json`, JSON.stringify(out, null, 1));
console.log("\nTOTAL", Object.values(out).reduce((a, b) => a + b.length, 0));
await br.close();
