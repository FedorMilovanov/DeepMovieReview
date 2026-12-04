// РЕД.108 — at what width does Chromium evaluate media queries when printing?
// Print a marker page whose text is chosen by media queries, then read the PDF.
// This settles whether a 680px DOM probe reproduces the printed layout.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 680, height: 900 } });
const html = `<!doctype html><meta charset="utf-8"><style>
  @page { size: A4; margin: 14mm 15mm }
  body { margin:0; font: 14px/1.6 monospace }
  .m::before { content: "BASE" }
  @media (max-width: 720px) { .m::before { content: "LE720" } }
  @media (max-width: 793px) { .m2::before { content: "LE793" } }
  @media (min-width: 794px) { .m3::before { content: "GE794" } }
  .probe { width: 100%; border: 1px solid #000 }
</style>
<div class="m"></div><div class="m2">x</div><div class="m3">y</div>
<div class="probe">WIDTHMARKER</div>`;
await page.setContent(html, { waitUntil: "load" });
await page.emulateMedia({ media: "print" });
writeFileSync("/tmp/w36/mq.pdf", await page.pdf({ format: "A4", printBackground: false }));
const dom = await page.evaluate(() => ({
  mq720: matchMedia("(max-width: 720px)").matches,
  innerWidth: innerWidth,
  probe: document.querySelector(".probe").getBoundingClientRect().width,
}));
console.log("DOM at viewport 680:", JSON.stringify(dom));
await br.close();
