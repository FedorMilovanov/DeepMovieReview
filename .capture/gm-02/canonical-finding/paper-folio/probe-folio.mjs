// РЕД.107 probe: does a printed sheet say what it is and which sheet it is?
// usage: node w35-folio.mjs PORT TAG
// A stack of 159 sheets, 73 of them one dossier, carries no title and no number.
// The DOM says what the sheet could be called (its h1); the PDF says what actually
// reaches the paper, including the margin bands where a folio would live.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w35"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["article", "/films/the-truman-show/article"], ["fast", "/films/the-fast-and-the-furious"],
  ["pilot", "/films/pilot-film"], ["second", "/films/second-fixture"],
  ["methodology", "/methodology"], ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const [port, tag] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [name, path] of ROUTES) {
  const page = await browser.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  const res = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(400);
  const dom = await page.evaluate(() => {
    const vis = (el) => el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
    const h1 = [...document.querySelectorAll("h1")];
    const title = document.title;
    const pageRules = [];
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      for (const r of rules) {
        if (r.cssText && r.cssText.startsWith("@page")) pageRules.push(r.cssText.slice(0, 200));
        if (r.media && [...r.media].some((m) => m.includes("print"))) {
          for (const inner of r.cssRules || []) {
            if (inner.cssText && inner.cssText.startsWith("@page")) pageRules.push(inner.cssText.slice(0, 240));
          }
        }
      }
    }
    return {
      title,
      h1: h1.map((h) => ({ text: (h.textContent || "").trim().replace(/\s+/g, " ").slice(0, 120), visible: vis(h), stringSet: getComputedStyle(h).stringSet || null })),
      pageRules,
    };
  });
  await page.pdf({ path: `${OUT}/pdf/${tag}-${name}.pdf`, format: "A4", printBackground: false, preferCSSPageSize: false });
  all.push({ route: name, path, status: res.status(), ...dom });
  console.log(`${name.padEnd(14)} h1 ${dom.h1.length} visible ${dom.h1.filter((h) => h.visible).length} :: ${dom.h1.map((h) => h.text.slice(0, 60)).join(" | ")}`);
  await page.close();
}
writeFileSync(`${OUT}/folio-dom-${tag}.json`, JSON.stringify(all, null, 1));
await browser.close();
