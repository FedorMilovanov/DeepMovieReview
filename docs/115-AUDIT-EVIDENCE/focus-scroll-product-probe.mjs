// The product page with one injected rule at a time (the tree itself is untouched):
// does the focus scroll disappear without scroll-padding-top or with a fixed header?
// Two Tab presses from scrollY 5000 at 1440x900 reach the brand link in the header.
// usage: node focus-scroll-product-probe.mjs <base> [headTree=/tmp/wt-1cac]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const [base = "http://127.0.0.1:3214", headTree = "/tmp/wt-1cac"] = process.argv.slice(2);
const require = createRequire(pathToFileURL(`${headTree}/package.json`).href);
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const variants = {
  "as shipped": "",
  "html scroll-padding-top:0": "html{scroll-padding-top:0 !important}",
  "header position:fixed": ".siteHeader{position:fixed !important;left:0;right:0}.appShell{padding-top:78px}",
};
for (const [name, css] of Object.entries(variants)) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 15000 });
  await page.waitForLoadState("networkidle", { timeout: 8000 });
  await page.evaluate(() => document.fonts.ready);
  if (css) await page.addStyleTag({ content: css });
  await page.evaluate(() => window.scrollTo(0, 5000));
  await page.waitForTimeout(800);
  const before = await page.evaluate(() => Math.round(scrollY));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => Math.round(scrollY));
  const active = await page.evaluate(() => document.activeElement?.className || document.activeElement?.tagName);
  console.log(`${name}: Tab x2 -> ${active}; scrollY ${before} -> ${after} (delta ${after - before})`);
  await context.close();
}
await browser.close();
