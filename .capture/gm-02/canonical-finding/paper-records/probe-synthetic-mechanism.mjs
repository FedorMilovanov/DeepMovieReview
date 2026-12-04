// РЕД.108 — root cause, isolated.
// Hypothesis: `break-inside: avoid` on a GRID CONTAINER stops breaks BETWEEN its
// rows, but does not stop a grid ITEM from fragmenting inside itself. A record
// that is a single row of two columns is all one row, so the container rule has
// nothing to prevent — the break falls inside the tall column's own text.
// Test: one row, two columns, the second column holding several paragraphs.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w36"; mkdirSync(OUT, { recursive: true });
const A="break-inside:avoid;page-break-inside:avoid";
const MODES = {
  auto: "",
  cont: `.rec{${A}}`,
  contAfter: `.rec{${A}} .rec > span{break-after:avoid;page-break-after:avoid}`,
  contAfterKids: `.rec{${A}} .rec > span{break-after:avoid;page-break-after:avoid} .rec > *{${A}}`,
  contAfterOff: `.rec{${A}} .rec > span{break-after:auto;page-break-after:auto}`,
};
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const mm of [230,236,242,248,252]) {
  for (const [mode, css] of Object.entries(MODES)) {
    const tag = `mech-${mode}-${mm}`;
    const page = await br.newPage({ viewport: { width: 794, height: 1000 } });
    await page.setContent(`<!doctype html><meta charset=utf-8><style>
      @page{size:A4;margin:14mm 15mm}
      body{margin:0;font:16px/1.5 Georgia,serif}
      .fill{height:${mm}mm}
      .rec{display:grid;grid-template-columns:minmax(140px,.3fr) minmax(0,1fr);gap:1.5rem;padding:1rem 0;border-bottom:1px solid #999}
      ${css}
    </style><div class=fill></div>
    <div class=rec><span>RECLABEL</span><div>
      <p>BEGINMARK one two three four five six seven eight nine ten.</p>
      <p>alpha bravo charlie delta echo foxtrot golf hotel india juliet.</p>
      <p>kilo lima mike november oscar papa quebec romeo sierra tango.</p>
      <p>uniform victor whiskey xray yankee zulu ENDMARK.</p>
    </div></div>`);
    await page.emulateMedia({ media: "print" });
    await page.pdf({ path: `${OUT}/pdf/${tag}.pdf`, format: "A4", printBackground: false });
    await page.close();
    out.push({ tag, mode, mm });
    process.stdout.write(`${tag} `);
  }
}
writeFileSync(`${OUT}/mech.json`, JSON.stringify(out));
console.log("");
await br.close();
