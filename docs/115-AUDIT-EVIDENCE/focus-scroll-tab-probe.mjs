// Does moving keyboard focus to the reading-outline trigger in the sticky header
// scroll the article? Real Tab presses, three viewports, three scroll positions.
// usage: node focus-scroll-tab-probe.mjs <base> [headTree=/tmp/wt-1cac]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const [base = "http://127.0.0.1:3214", headTree = "/tmp/wt-1cac"] = process.argv.slice(2);
const require = createRequire(pathToFileURL(`${headTree}/package.json`).href);
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [width, height] of [[1440, 900], [900, 320], [390, 844]]) {
  for (const start of [1007, 5000, 24471]) {
    const context = await browser.newContext({ viewport: { width, height }, locale: "ru-RU" });
    const page = await context.newPage();
    await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 15000 });
    await page.waitForLoadState("networkidle", { timeout: 8000 });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(y => window.scrollTo(0, y), start);
    await page.waitForTimeout(900);
    const before = await page.evaluate(() => Math.round(scrollY));
    let tabs = 0;
    let reached = false;
    for (; tabs < 40; tabs += 1) {
      await page.keyboard.press("Tab");
      reached = await page.evaluate(() => document.activeElement?.classList?.contains("readingOutlineTrigger") === true);
      if (reached) break;
    }
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => Math.round(scrollY));
    console.log(`${width}x${height} start=${start}: Tab x${tabs + 1} -> ${reached ? "trigger" : "not reached"}; scrollY ${before} -> ${after} (delta ${after - before})`);
    await context.close();
  }
}
await browser.close();
