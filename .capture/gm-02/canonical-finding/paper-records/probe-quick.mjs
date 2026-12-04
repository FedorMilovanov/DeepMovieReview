// РЕД.108 — fast carrier check on the three routes that carry records.
// usage: node w36-quick.mjs PORT TAG CSS_FILE
import { chromium } from "playwright-core";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w36"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const [port, tag, cssFile] = process.argv.slice(2);
const css = cssFile && cssFile !== "-" ? readFileSync(cssFile, "utf8") : "";
const ROUTES = [["making", "/films/the-truman-show/making"], ["truman", "/films/the-truman-show"],
                ["methodology", "/methodology"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 794, height: 1000 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(500);
  await page.pdf({ path: `${OUT}/pdf/${tag}-${route}.pdf`, format: "A4", printBackground: false });
  await page.close();
}
// Filter the baseline record list to these routes so split.py finds every PDF.
const all = JSON.parse(readFileSync(`${OUT}/records-before.json`, "utf8"));
const names = new Set(ROUTES.map((r) => r[0]));
writeFileSync(`${OUT}/records-${tag}.json`, JSON.stringify(all.filter((r) => names.has(r.route))));
await br.close();
console.log(tag, "done");
