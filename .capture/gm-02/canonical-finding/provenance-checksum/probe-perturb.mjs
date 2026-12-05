// W38 — perturbation: does the carrier hold by construction, or by a lucky layout?
// Prepend a spacer of 0/4/8/12/16/20mm so every record lands at a different
// offset on the sheet, then print. Also test the edition cell's spill: it runs
// 259px past its own 338.5px column on paper. Does it ever collide with the
// neighbouring column, or lose its tail?
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w38"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3225";
const TAG = process.argv[3];
const CSS = process.argv[4] ? readFileSync(process.argv[4], "utf8") : "";
const OFFSETS = [0, 4, 8, 12, 16, 20];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const mm of OFFSETS) {
  const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  if (CSS) await page.addStyleTag({ content: CSS });
  if (mm > 0) {
    await page.addStyleTag({ content: `@media print { html body .appShell::before { content:""; display:block; height:${mm}mm; } }` });
  }
  await page.waitForTimeout(1500);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(400);
  await page.pdf({ path: `${OUT}/pdf/pert-${TAG}-${mm}.pdf`, format: "A4", printBackground: false });
  await page.close();
  process.stdout.write(`${mm}mm `);
}
console.log("");
await br.close();
