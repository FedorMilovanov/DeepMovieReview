// РЕД.108 — does the carrier selector actually match the record that splits?
// Run at 794px (A4 paper width) because that is the width Chromium uses for
// media queries when printing; 680px is only the page AREA.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const css = readFileSync(process.argv[2] || "/tmp/w36/cand/c-avoidonly.css", "utf8");
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 794, height: 1000 }, reducedMotion: "reduce" });
await page.goto("http://127.0.0.1:3225/films/the-truman-show", { waitUntil: "load" });
await page.waitForTimeout(2200);
await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
await page.emulateMedia({ media: "print" });
await page.waitForTimeout(400);
const probe = () => {
  const out = [];
  for (const li of document.querySelectorAll(".filmSourceList > li")) {
    const s = getComputedStyle(li);
    out.push({
      text: (li.textContent || "").trim().replace(/\s+/g, " ").slice(0, 34),
      display: s.display, breakInside: s.breakInside, cols: s.gridTemplateColumns,
      inAppShell: !!li.closest(".appShell"),
      matchesCarrier: li.matches("html body .appShell :where(.filmSourceList) > li"),
      h: Math.round(li.getBoundingClientRect().height),
    });
  }
  return { appShellCount: document.querySelectorAll(".appShell").length, rows: out };
};
console.log("BEFORE", JSON.stringify(await page.evaluate(probe), null, 1).slice(0, 1400));
await page.addStyleTag({ content: css });
await page.waitForTimeout(400);
const after = await page.evaluate(probe);
console.log("AFTER appShell:", after.appShellCount);
for (const r of after.rows) console.log(" ", r.breakInside, r.display, r.matchesCarrier, r.cols, "|", r.text);
await br.close();
