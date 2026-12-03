// РЕД.104, part 2: the reduced-motion sheet of the living-frame lab.
// CSS-module names are hashed, so the selectors are resolved from the live DOM.
// usage: node w32-lab.mjs PORT TAGPREFIX
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const [port, prefix] = process.argv.slice(2);
mkdirSync("/tmp/w32/pdf", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });

const VARIANTS = ["none", "t1", "t2", "t3", "t4"];
for (const variant of VARIANTS) {
  const page = await browser.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${port}/labs/living-frame`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  const names = await page.evaluate(() => {
    const pick = (frag) => {
      const el = document.querySelector(`[class*="${frag}"]`);
      return el ? [...el.classList].find((c) => c.includes(frag)) : null;
    };
    return { shell: pick("labShell"), topline: pick("experimentTopline"), frame: pick("frame"),
      experiment: pick("experiment") };
  });
  const S = names.shell, T = names.topline, F = names.frame;
  const rules = {
    none: "",
    t1: `.${S} .${T}{break-after:avoid;page-break-after:avoid}`,
    t2: `.${S} .${T}{break-after:avoid;page-break-after:avoid;break-inside:avoid;page-break-inside:avoid}`,
    t3: `.${S} .${F}{break-before:avoid;page-break-before:avoid}`,
    t4: `.${S} .${T}{break-after:avoid;page-break-after:avoid} .${S} .${F}{break-before:avoid;page-break-before:avoid}`,
  }[variant];
  if (rules) await page.addStyleTag({ content: `@media print{${rules}}` });
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(500);
  await page.pdf({ path: `/tmp/w32/pdf/${prefix}${variant}-living-frame.pdf`, format: "A4", printBackground: false });
  console.log(`${prefix}${variant}: names ${JSON.stringify(names)}`);
  await page.close();
}
await browser.close();
