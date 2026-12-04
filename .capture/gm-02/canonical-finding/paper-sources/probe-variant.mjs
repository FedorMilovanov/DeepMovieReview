// РЕД.106 — candidate carriers for the printed address, measured on the sheet.
// usage: node w34-variant.mjs PORT
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w34"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const [port] = process.argv.slice(2);
const FAMILY = ["html body .appShell :where(.productionSourceEntry) > a", "html body .appShell :where(.filmSourceList) a"];
// a pseudo-element attaches to the LAST selector of a list, not to the whole list
const SCOPE = FAMILY.join(", ");
const AFTER = FAMILY.map((s) => s + "::after").join(", ");
const VARIANTS = {
  none: "",
  v1block: `${SCOPE}{display:block}${AFTER}{content:attr(href);display:block;word-break:break-all}`,
  v2plain: `${AFTER}{content:attr(href);display:block;word-break:break-all}`,
  v3small: `${AFTER}{content:attr(href);display:block;word-break:break-all;font-size:.85em}`,
  v4inline: `${AFTER}{content:" — " attr(href);word-break:break-all}`,
  v5nobreak: `${AFTER}{content:attr(href);display:block}`,
};
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const report = {};
for (const [name, css] of Object.entries(VARIANTS)) {
  report[name] = { css };
  for (const [route, path] of [["making", "/films/the-truman-show/making"], ["truman", "/films/the-truman-show"]]) {
    const page = await browser.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    if (css) await page.addStyleTag({ content: `@media print{${css}}` });
    await page.emulateMedia({ media: "print" });
    await page.waitForTimeout(400);
    writeFileSync(`${OUT}/pdf/${name}-${route}.pdf`, await page.pdf({ format: "A4", printBackground: false }));
    const geo = await page.evaluate(() => {
      const docW = document.documentElement.clientWidth;
      let past = 0, widest = 0;
      for (const el of document.querySelectorAll("body *")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1) continue;
        if (r.right > docW + 1) past++;
        widest = Math.max(widest, Math.round(r.right));
      }
      return { docW, past, widest };
    });
    report[name][route] = geo;
    console.log(`${name.padEnd(10)} ${route.padEnd(8)} docW ${geo.docW} pastEdge ${geo.past} widest ${geo.widest}`);
    await page.close();
  }
}
writeFileSync(`${OUT}/variants.json`, JSON.stringify(report, null, 1));
await browser.close();
