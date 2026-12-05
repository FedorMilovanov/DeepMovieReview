// W38 — the clipped checksum, element by element, on paper and on screen.
// The source locator prints 58 of 64 hex characters; the tail B3B575 appears
// nowhere on that sheet. URLs beside it DO wrap, because РЕД.106 gave `a::after`
// word-break:break-all. The locator text got nothing. Find out what the element
// actually computes and whether the screen clips it too.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const HASH = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const [label, width, media] of [
  ["print680", 680, "print"], ["print794", 794, "print"],
  ["screen390", 390, "screen"], ["screen768", 768, "screen"], ["screen1440", 1440, "screen"],
]) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media });
  await page.waitForTimeout(1400);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(300);
  const r = await page.evaluate(({ HASH }) => {
    const els = [...document.querySelectorAll("p, strong")].filter((e) => e.textContent.includes(HASH));
    return els.map((el) => {
      const chain = [];
      let n = el;
      for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) {
        const cs = getComputedStyle(n);
        chain.push({ tag: n.tagName, cls: String(n.className || "").slice(0, 40),
                     display: cs.display, overflowWrap: cs.overflowWrap, wordBreak: cs.wordBreak,
                     whiteSpace: cs.whiteSpace, overflow: cs.overflow, textOverflow: cs.textOverflow,
                     minWidth: cs.minWidth, cols: cs.gridTemplateColumns.slice(0, 44),
                     w: Math.round(n.getBoundingClientRect().width),
                     scrollW: n.scrollWidth, clientW: n.clientWidth });
      }
      // measure the rendered text width of the token itself
      const range = document.createRange();
      const txt = el.textContent;
      const at = txt.indexOf(HASH);
      let tokenWidth = null;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const nd = walker.currentNode;
        const k = (nd.textContent || "").indexOf(HASH);
        if (k >= 0) {
          range.setStart(nd, k); range.setEnd(nd, k + HASH.length);
          const rects = [...range.getClientRects()];
          tokenWidth = { lines: rects.length,
                         rights: rects.map((x) => Math.round(x.right * 10) / 10),
                         widths: rects.map((x) => Math.round(x.width * 10) / 10) };
          break;
        }
      }
      return { chain, tokenWidth, visible: el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true }) };
    });
  }, { HASH });
  out.push({ label, width, media, elements: r });
  console.log(`\n=== ${label} (${media} @ ${width})`);
  for (const e of r) {
    const c = e.chain[0];
    console.log(`  ${c.tag}.${c.cls || "-"} w=${c.w} wrap=${c.overflowWrap} break=${c.wordBreak} scroll=${c.scrollW}/${c.clientW} tokenLines=${e.tokenWidth ? e.tokenWidth.lines : "?"} rights=${e.tokenWidth ? JSON.stringify(e.tokenWidth.rights) : "?"}`);
    for (const a of e.chain.slice(1)) console.log(`     ^ ${a.tag}.${a.cls || "-"} disp=${a.display} wrap=${a.overflowWrap} w=${a.w} cols=${a.cols}`);
  }
  await page.close();
}
writeFileSync("/tmp/w38/hash.json", JSON.stringify(out, null, 1));
await br.close();
