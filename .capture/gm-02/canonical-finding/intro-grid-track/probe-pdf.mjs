// W39 / РЕД.111 — print every route to A4 and keep the PDF for ink analysis.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const OUT = "/tmp/w39/pdf"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3226";
const TAG = process.argv[3] || "fixed";
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"],
  ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2100);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.waitForTimeout(1600);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(500);
  await page.pdf({ path: `${OUT}/${TAG}-${route}.pdf`, format: "A4", printBackground: false,
                   margin: { top: "14mm", bottom: "14mm", left: "14mm", right: "14mm" } });
  console.log(`${route.padEnd(14)} pdf written`);
  await page.close();
}
await br.close();
