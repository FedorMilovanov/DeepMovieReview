// W38 — a DOM that tells the truth about paper.
//
// Measured with marker rules printed on the sheet: the printer evaluates media
// queries at the FULL A4 page width (794px) while the content box is only 680px
// (510.75pt between the 15mm side margins). No viewport reproduces both at once:
//   viewport 680 + print  -> MQ <=720 matches, guard fires, single column, fits
//   viewport 794 + print  -> MQ correct, but the content box is 794px, so the
//                            provenance column is 592px and the token fits
//   real A4 paper         -> MQ 794 (guard inert) AND content 680px -> clipped
//
// So set the viewport to 794 (correct media queries) and constrain the root to
// 680px (correct content box). Verify it reproduces the PDF's truncation.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const CSS = process.argv[3] ? readFileSync(process.argv[3], "utf8") : "";
const HASH = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
await page.waitForTimeout(2100);
await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
await page.emulateMedia({ media: "print" });
await page.addStyleTag({ content: "html { width: 680px !important; }" });
if (CSS) await page.addStyleTag({ content: CSS });
await page.waitForTimeout(1600);
await page.evaluate(() => { void document.body.offsetHeight; });
await page.waitForTimeout(400);
const r = await page.evaluate(({ HASH }) => {
  const out = { mq720: matchMedia("(max-width:720px)").matches,
                mq900: matchMedia("(max-width:900px)").matches,
                rootW: document.documentElement.getBoundingClientRect().width,
                elements: [] };
  for (const el of [...document.querySelectorAll("p, strong")].filter((e) => e.textContent.includes(HASH))) {
    const cs = getComputedStyle(el);
    const li = el.closest("li");
    const cell = el.closest("li > div") || el.parentElement;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let token = null;
    while (walker.nextNode()) {
      const nd = walker.currentNode;
      const k = (nd.textContent || "").indexOf(HASH);
      if (k >= 0) {
        const rg = document.createRange();
        rg.setStart(nd, k); rg.setEnd(nd, k + HASH.length);
        const rects = [...rg.getClientRects()];
        token = { lines: rects.length, width: Math.round(rects[0].width * 10) / 10,
                  right: Math.round(Math.max(...rects.map((x) => x.right)) * 10) / 10 };
        break;
      }
    }
    out.elements.push({
      tag: el.tagName, inList: !!li,
      overflowWrap: cs.overflowWrap, wordBreak: cs.wordBreak,
      clientW: el.clientWidth, scrollW: el.scrollWidth, over: el.scrollWidth - el.clientWidth,
      cellW: Math.round(cell.getBoundingClientRect().width * 10) / 10,
      cols: li ? getComputedStyle(li).gridTemplateColumns : getComputedStyle(el.parentElement.parentElement).gridTemplateColumns,
      token,
    });
  }
  return out;
}, { HASH });
console.log(JSON.stringify(r, null, 1));
writeFileSync("/tmp/w38/paperdom.json", JSON.stringify(r, null, 1));
await page.close();
await br.close();
