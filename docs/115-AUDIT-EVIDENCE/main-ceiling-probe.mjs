// Probe: does a longer ceiling help the final outline wait? The audit of main
// 8abd563 raised INTERACTION_TIMEOUT_MS from 30 s to 60 s for this wait
// (accessibility-audit.mjs:36-44). The failing runs land on scrollY 46498, where
// the last section's top (272.58 px) is below the scroll-spy line (252 px).
// This probe puts the page exactly there and watches the last contents link for
// 65 s, then repeats at the two positions the passing runs land on.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
const page = await context.newPage();
await page.goto(`${base}/films/the-truman-show?spoilers=full`);
await page.waitForLoadState("networkidle");
const watch = (top, ms) => page.evaluate(async ({ top, ms }) => {
  window.scrollTo({ top, behavior: "instant" });
  const last = [...document.querySelectorAll(".articleSection")].at(-1);
  const link = document.querySelector(".readingOutlinePanel a:last-child");
  // The scroll-spy updates on the next animation frame; let it run before watching.
  for (let index = 0; index < 3; index++) await new Promise(resolve => requestAnimationFrame(resolve));
  const start = performance.now();
  let markedAfter = null;
  while (performance.now() - start < ms) {
    if (link?.getAttribute("aria-current") === "location") {
      markedAfter = Math.round(performance.now() - start);
      break;
    }
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  const current = document.querySelector('.readingOutlinePanel a[aria-current="location"]');
  return { top, watchedMs: Math.round(performance.now() - start), scrollY, lastTop: last.getBoundingClientRect().top,
    lastLink: link?.getAttribute("href") ?? null, markedAfterMs: markedAfter, current: current?.getAttribute("href") ?? null };
}, { top, ms });
for (const [top, ms] of [[46498, 65000], [46577, 3000], [46611, 3000], [46498, 5000]]) {
  console.log(`[ceiling] ${JSON.stringify(await watch(top, ms))}`);
}
await browser.close();
