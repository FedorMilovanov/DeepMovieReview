// W37 — why does a declared `widows:3` leave 2 lines?
// Hypothesis: the three violating paragraphs are all FIVE lines. orphans:3 +
// widows:3 = 6 > 5, so no legal split exists; the correct behaviour is to move the
// whole paragraph, but Chromium honours orphans and breaks anyway, leaving a
// 2-line widow. Test paragraphs of 3..8 lines against a filler sweep, and compare
// `orphans/widows` alone with `break-inside:avoid`.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w37"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const WORDS = "alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu";
const MODES = {
  ow: "orphans:3;widows:3",
  owAvoid: "orphans:3;widows:3;break-inside:avoid;page-break-inside:avoid",
  plain: "",
};
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const nlines of [3, 4, 5, 6, 7, 8]) {
  for (const [mode, css] of Object.entries(MODES)) {
    for (const mm of [248, 251, 254, 257]) {
      const tag = `ow2-${mode}-${nlines}-${mm}`;
      const page = await br.newPage({ viewport: { width: 794, height: 1000 } });
      // Build a paragraph of exactly nlines by using explicit <br> so the line
      // count is a controlled variable, not a function of the measure.
      // Short segments so each <br> is exactly ONE physical line at this measure.
      const body = Array.from({ length: nlines }, (_, i) =>
        i === 0 ? "STARTMARK alpha bravo charlie" :
        (i === nlines - 1 ? "delta echo foxtrot ENDMARK" : `line${i} golf hotel india juliet`)).join("<br>");
      await page.setContent(`<!doctype html><meta charset=utf-8><style>
        @page{size:A4;margin:14mm 15mm}
        body{margin:0;font:10.5pt/1.45 Georgia,serif}
        .fill{height:${mm}mm}
        p{margin:0;${css}}
      </style><div class=fill></div><p>${body}</p>`);
      await page.emulateMedia({ media: "print" });
      await page.pdf({ path: `${OUT}/pdf/${tag}.pdf`, format: "A4", printBackground: false });
      await page.close();
      out.push({ tag, mode, nlines, mm });
    }
  }
}
writeFileSync(`${OUT}/ow2.json`, JSON.stringify(out));
console.log("generated", out.length);
await br.close();
