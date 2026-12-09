// Isolated comparison on the exact main tree: what scrolls the page when the
// audit focuses an element - Playwright's locator.focus() or the DOM focus()?
// One fresh page per case. Read-only.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const cases = [
  { name: "trigger, locator.focus()", target: ".readingOutlineTrigger", start: 1007, kind: "locator", css: "" },
  { name: "trigger, DOM focus()", target: ".readingOutlineTrigger", start: 1007, kind: "dom", css: "" },
  { name: "trigger, locator.focus(), scroll-behavior:auto", target: ".readingOutlineTrigger", start: 1007, kind: "locator", css: "html{scroll-behavior:auto !important}" },
  { name: "summary, locator.focus()", target: "#article-verdict .articleQualifications summary", start: 1004, kind: "locator", css: "" },
  { name: "summary, DOM focus()", target: "#article-verdict .articleQualifications summary", start: 1004, kind: "dom", css: "" },
  { name: "summary, locator.focus(), scroll-behavior:auto", target: "#article-verdict .articleQualifications summary", start: 1004, kind: "locator", css: "html{scroll-behavior:auto !important}" },
];
for (const c of cases) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 30000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled, null, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  if (c.css) await page.addStyleTag({ content: c.css });
  await page.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), c.start);
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => scrollY);
  if (c.kind === "locator") {
    await page.locator(c.target).focus();
  } else {
    await page.evaluate(sel => document.querySelector(sel).focus(), c.target);
  }
  const immediate = await page.evaluate(() => scrollY);
  await page.waitForTimeout(300);
  const at300 = await page.evaluate(() => scrollY);
  await page.waitForTimeout(2700);
  const settled = await page.evaluate(sel => ({ y: scrollY, focused: document.activeElement === document.querySelector(sel) }), c.target);
  console.log(`${c.name}: ${before} -> ${immediate} (300 ms: ${at300}; 3 s: ${settled.y}; focused ${settled.focused})`);
  await context.close();
}
await browser.close();
