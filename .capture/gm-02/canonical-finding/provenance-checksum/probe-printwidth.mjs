// W38 — what width does the PRINTER actually use for media queries?
// The DOM probe at viewport 680 + print media says `(max-width:720px)` matches,
// so responsive.css's overflow-wrap guard fires and nothing overflows. The real
// A4 PDF truncates the same token. Both cannot describe one layout. Settle it by
// making the sheet itself report the answer: marker rules that print a different
// string in each media-query band, plus a full-width ruler whose drawn edge gives
// the content box in points.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const CSS = `
@media print {
  html body .appShell .w38probe { display:block !important; font:12pt monospace; color:#000; }
  html body .appShell .w38probe::after { content:"MQ-NONE"; }
  html body .appShell .w38ruler { display:block !important; height:6pt; background:#000; width:100%; }
}
@media print and (max-width:600px)  { html body .appShell .w38probe::after { content:"MQ-le600"; } }
@media print and (min-width:601px) and (max-width:720px) { html body .appShell .w38probe::after { content:"MQ-601to720"; } }
@media print and (min-width:721px) and (max-width:793px) { html body .appShell .w38probe::after { content:"MQ-721to793"; } }
@media print and (min-width:794px) and (max-width:800px) { html body .appShell .w38probe::after { content:"MQ-794to800"; } }
@media print and (min-width:801px) { html body .appShell .w38probe::after { content:"MQ-ge801"; } }
`;
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const width of [680, 794]) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(2100);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.addStyleTag({ content: CSS });
  await page.evaluate(() => {
    const shell = document.querySelector(".appShell");
    const probe = document.createElement("div");
    probe.className = "w38probe";
    probe.textContent = "W38-PROBE ";
    const ruler = document.createElement("div");
    ruler.className = "w38ruler";
    shell.prepend(ruler);
    shell.prepend(probe);
  });
  await page.waitForTimeout(1400);
  await page.pdf({ path: `/tmp/w38/pdf/mq-${width}.pdf`, format: "A4", printBackground: true });
  await page.close();
  out.push(width);
  console.log("printed", width);
}
writeFileSync("/tmp/w38/mq-widths.json", JSON.stringify(out));
await br.close();
