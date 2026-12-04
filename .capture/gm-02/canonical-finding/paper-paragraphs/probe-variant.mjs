// W37 — carriers for the unsatisfiable orphans/widows constraint.
// A paragraph shorter than orphans+widows lines has NO legal split. Chromium
// keeps orphans and breaks anyway, leaving a 2-line widow. Carriers:
//   v1 avoid on every paragraph in the essay
//   v2 avoid on .articleParagraph only (the journal's body paragraph)
//   v3 raise the promise to 4/4 (does it make things worse?)
//   v4 lower it to 2/2 (matches the UA default: honest, but does it fix?)
//   v5 avoid only on short paragraphs, selected by a line-count proxy
// Each is printed on the three routes that carry body text, plus a control.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w37"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3225";
const ROUTES = [["making", "/films/the-truman-show/making"], ["truman", "/films/the-truman-show"],
                ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"]];
const S = "html body .appShell";
const VARIANTS = {
  v0none: "",
  v1allP: `@media print{${S} p{break-inside:avoid;page-break-inside:avoid}}`,
  v2body: `@media print{${S} :where(.articleParagraph){break-inside:avoid;page-break-inside:avoid}}`,
  v3four: `@media print{${S} :where(p,li,dd,td,th,figcaption){orphans:4;widows:4}}`,
  v4two: `@media print{${S} :where(p,li,dd,td,th,figcaption){orphans:2;widows:2}}`,
  v5bodyPlusIntro: `@media print{${S} :where(.articleParagraph, .sectionIntro, .articleStandfirst){break-inside:avoid;page-break-inside:avoid}}`,
};
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const sheets = {};
for (const [name, css] of Object.entries(VARIANTS)) {
  sheets[name] = {};
  for (const [route, path] of ROUTES) {
    const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    await page.emulateMedia({ media: "print" });
    if (css) await page.addStyleTag({ content: css });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { void document.body.offsetHeight; });
    await page.waitForTimeout(400);
    await page.pdf({ path: `${OUT}/pdf/${name}-${route}.pdf`, format: "A4", printBackground: false });
    await page.close();
    process.stdout.write(`${name}/${route} `);
  }
}
writeFileSync(`${OUT}/variants.json`, JSON.stringify(VARIANTS, null, 1));
console.log("\ndone");
await br.close();
