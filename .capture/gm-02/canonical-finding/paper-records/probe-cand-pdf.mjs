// РЕД.108 — print the candidate carriers to PDF for the split locator.
// usage: node w36-cand-pdf.mjs PORT TAG CSS_FILE
// Same page setup as w36-records.mjs so records-{TAG}.json stays comparable.
import { chromium } from "playwright-core";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w36"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const [port, tag, cssFile] = process.argv.slice(2);
const css = cssFile && cssFile !== "-" ? readFileSync(cssFile, "utf8") : "";
const ROUTES = [["making", "/films/the-truman-show/making"], ["truman", "/films/the-truman-show"],
                ["methodology", "/methodology"], ["fast", "/films/the-fast-and-the-furious"],
                ["pilot", "/films/pilot-film"], ["second", "/films/second-fixture"],
                ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
                ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
                ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
                ["home", "/"], ["films", "/films"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const sheets = {};
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(500);
  await page.pdf({ path: `${OUT}/pdf/${tag}-${route}.pdf`, format: "A4", printBackground: false });
  await page.close();
  process.stdout.write(`${tag} ${route} `);
}
console.log("");
writeFileSync(`${OUT}/cand-css-${tag}.json`, JSON.stringify({ tag, css }, null, 1));
await br.close();
