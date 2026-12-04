// РЕД.108 — perturbation proof: does the carrier hold when pagination moves?
// A "0 splits" result on one pagination is not evidence: a rule can appear to
// work because the record happened to land in a comfortable spot. A spacer of
// N mm is prepended so every record lands at a different offset on the sheet.
// A carrier that keeps records whole at EVERY offset works by rule, not luck.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w36"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3225";
const ROUTES = [["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"]];
const VARIANTS = {
  none: "",
  cont: readFileSync("/tmp/w36/cand/c-avoidonly.css", "utf8"),
  kids: readFileSync("/tmp/w36/cand/e-items.css", "utf8"),
};
const SHIFTS = [0, 4, 8, 12, 16, 20];
const all = JSON.parse(readFileSync(`${OUT}/records-before.json`, "utf8"));
const names = new Set(ROUTES.map((r) => r[0]));
const recs = all.filter((r) => names.has(r.route));
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [v, css] of Object.entries(VARIANTS)) {
  for (const mm of SHIFTS) {
    const tag = `pert-${v}-${mm}`;
    for (const [route, path] of ROUTES) {
      const page = await br.newPage({ viewport: { width: 794, height: 1000 }, reducedMotion: "reduce" });
      await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
      await page.waitForTimeout(2000);
      await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
      await page.emulateMedia({ media: "print" });
      if (css) await page.addStyleTag({ content: css });
      if (mm > 0) {
        await page.evaluate((h) => {
          const d = document.createElement("div");
          d.style.cssText = "height:" + h + "mm;font-size:0;line-height:0";
          document.body.insertBefore(d, document.body.firstChild);
        }, mm);
      }
      await page.waitForTimeout(350);
      await page.pdf({ path: `${OUT}/pdf/${tag}-${route}.pdf`, format: "A4", printBackground: false });
      await page.close();
    }
    writeFileSync(`${OUT}/records-${tag}.json`, JSON.stringify(recs));
    process.stdout.write(`${tag} `);
  }
}
console.log("");
await br.close();
