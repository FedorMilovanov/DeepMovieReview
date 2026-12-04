// РЕД.107 — carriers for the folio and the running title, measured on paper.
// usage: node w35-variant.mjs PORT
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w35"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3225";
const ROUTES = [["making", "/films/the-truman-show/making"], ["truman", "/films/the-truman-show"], ["home", "/"]];
const FOLIO = '@bottom-right{content:counter(page) " / " counter(pages);font-size:8pt;color:#404040;font-variant-numeric:tabular-nums}';
const TITLE = (extra = "") => `@top-left{content:string(paperTitle);font-size:8pt;color:#404040;${extra}}`;
const SET = "html body .appShell h1{string-set:paperTitle content()}";
const VARIANTS = {
  v0none: "",
  v1folio: `@page{${FOLIO}}`,
  v2title: `@page{${FOLIO}${TITLE()}}${SET}`,
  v3clip: `@page{${FOLIO}${TITLE("white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150mm")}}${SET}`,
  v4center: `@page{@bottom-center{content:counter(page) " / " counter(pages);font-size:8pt;color:#404040}${TITLE()}}${SET}`,
  v5section: `@page{${FOLIO}${TITLE()}@top-right{content:string(paperSection);font-size:8pt;color:#404040;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60mm}}${SET}html body .appShell h2{string-set:paperSection content()}`,
};
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = {};
for (const [name, css] of Object.entries(VARIANTS)) {
  out[name] = { css };
  for (const [route, path] of ROUTES) {
    const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    await page.emulateMedia({ media: "print" });
    if (css) await page.addStyleTag({ content: css });
    await page.waitForTimeout(300);
    await page.pdf({ path: `${OUT}/pdf/${name}-${route}.pdf`, format: "A4", printBackground: false });
    out[name][route] = { written: true };
    console.log(`${name.padEnd(10)} ${route.padEnd(8)} written`);
    await page.close();
  }
}
writeFileSync(`${OUT}/folio-variants.json`, JSON.stringify(out, null, 1));
await br.close();
