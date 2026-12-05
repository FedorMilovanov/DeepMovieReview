// W38 — long unbreakable tokens: do they reach paper whole?
// РЕД.106 gave the printed ADDRESSES `word-break: break-all; overflow-wrap:
// anywhere`. The locator text next to them got nothing, so a 64-character SHA-256
// runs past the column and is clipped: 58 of 64 characters print, and the tail is
// gone. A truncated checksum is worse than none — it looks complete.
// This collects every long token in the DOM, on screen AND under print media,
// with the computed wrapping properties of its own element.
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
const MIN = 28;
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [route, path] of ROUTES) {
  for (const media of ["screen", "print"]) {
    const page = await br.newPage({ viewport: { width: media === "print" ? 680 : 1440, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    await page.emulateMedia({ media });
    await page.waitForTimeout(1400);
    await page.evaluate(() => { void document.body.offsetHeight; });
    await page.waitForTimeout(300);
    const rows = await page.evaluate(({ route, media, MIN }) => {
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const el = node.parentElement;
        if (!el) continue;
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const txt = node.textContent || "";
        for (const tok of txt.split(/\s+/)) {
          if (tok.length < MIN) continue;
          if (seen.has(tok)) continue;
          seen.add(tok);
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          out.push({ route, media, token: tok, len: tok.length,
                     tag: el.tagName, cls: String(el.className || "").slice(0, 50),
                     chain: (() => { const p = []; let n = el;
                       for (let i = 0; i < 3 && n && n !== document.body; i++, n = n.parentElement)
                         p.push(n.tagName.toLowerCase() + (String(n.className || "").trim() ? "." + String(n.className).trim().split(/\s+/)[0] : ""));
                       return p.join(" < "); })(),
                     overflowWrap: cs.overflowWrap, wordBreak: cs.wordBreak,
                     whiteSpace: cs.whiteSpace, overflow: cs.overflow,
                     boxRight: Math.round(r.right * 10) / 10, boxWidth: Math.round(r.width * 10) / 10,
                     scrollW: el.scrollWidth, clientW: el.clientWidth });
        }
      }
      return out;
    }, { route, media, MIN });
    all.push(...rows);
    await page.close();
  }
  const p = all.filter((r) => r.route === route && r.media === "print");
  console.log(`${route.padEnd(14)} long tokens (print) ${p.length}`);
}
writeFileSync(`${OUT}/tokens.json`, JSON.stringify(all, null, 1));
console.log("TOTAL", all.length);
await br.close();
