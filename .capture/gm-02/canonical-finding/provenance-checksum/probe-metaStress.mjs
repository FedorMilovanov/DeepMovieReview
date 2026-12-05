// W38 — is the edition cell's 259px spill harmless by construction, or by luck?
// On paper `.filmMethodMeta` is two 338.5px columns. The checksum line runs from
// x=57.9pt to 477.4pt — straight through the second column's x-range (312.9pt+).
// It survives only because the neighbouring revision-date cell is SHORT, so no
// line of theirs shares its y. Give the neighbour a realistic second line (a
// review note, the kind the record already carries elsewhere) and see whether
// the two inks collide.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const TAG = process.argv[3];
const CSS = process.argv[4] ? readFileSync(process.argv[4], "utf8") : "";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
await page.waitForTimeout(2200);
await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
await page.emulateMedia({ media: "print" });
if (CSS) await page.addStyleTag({ content: CSS });
// realistic: the edition cell is index 2; on paper the grid is 2 columns, so
// its column partner is index 3 (the revision-date cell). Give THAT one a
// second line of prose, the kind the record already carries elsewhere.
await page.evaluate(() => {
  const cells = document.querySelectorAll(".filmMethodMeta > div");
  const target = cells[3];
  if (target) {
    const extra = document.createElement("strong");
    extra.textContent = "Повторная независимая проверка исходного файла выполнена 2026-11-04; расхождений с реестром не найдено.";
    target.append(extra);
  }
});
await page.waitForTimeout(1500);
await page.evaluate(() => { void document.body.offsetHeight; });
await page.waitForTimeout(400);
await page.pdf({ path: `/tmp/w38/pdf/stress-${TAG}.pdf`, format: "A4", printBackground: false });
await page.close();
await br.close();
console.log("printed stress", TAG);
