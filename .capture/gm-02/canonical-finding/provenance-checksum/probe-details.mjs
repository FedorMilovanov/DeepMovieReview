// W38 — did every previous wave's probe hide a defect?
// Every probe so far ran `for (const d of details) d.open = true` before printing.
// If the print stylesheet does NOT reveal closed disclosures, that intervention
// masked real content loss: a reader pressing Ctrl+P would get less than the
// probes reported. Print each route TWICE — untouched, and with details forced
// open — and compare the ink.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w38"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3225";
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
const rows = [];
for (const [route, path] of ROUTES) {
  const rec = { route };
  for (const force of [false, true]) {
    const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    const before = await page.evaluate(() => ({
      total: document.querySelectorAll("details").length,
      closed: [...document.querySelectorAll("details")].filter((d) => !d.open).length,
    }));
    if (force) await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    await page.emulateMedia({ media: "print" });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { void document.body.offsetHeight; });
    await page.waitForTimeout(400);
    const tag = force ? "forced" : "untouched";
    await page.pdf({ path: `${OUT}/pdf/${tag}-${route}.pdf`, format: "A4", printBackground: false });
    rec[tag] = before;
    await page.close();
  }
  rows.push(rec);
  console.log(`${route.padEnd(14)} details=${rec.untouched.total} closed=${rec.untouched.closed}`);
}
writeFileSync(`${OUT}/details.json`, JSON.stringify(rows, null, 1));
await br.close();
