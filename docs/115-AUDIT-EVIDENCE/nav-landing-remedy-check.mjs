// Does the proxy really put the attribute on <html>, does it survive a client-side navigation,
// and does the DIVE return land at the top through it?
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL(`${process.cwd()}/package.json`).href);
const { chromium } = require("playwright-core");
const base = (process.argv[2] ?? "http://127.0.0.1:3216").replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const state = page => page.evaluate(() => ({
  url: location.pathname + location.search + location.hash, y: Math.round(window.scrollY),
  max: Math.round(document.documentElement.scrollHeight - innerHeight),
  attribute: document.documentElement.dataset.scrollBehavior ?? null,
  css: getComputedStyle(document.documentElement).scrollBehavior,
}));
for (let index = 1; index <= 3; index += 1) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", error => problems.push("pageerror: " + error.message));
  page.on("console", message => { if (message.type() === "error" || message.type() === "warning") problems.push(`${message.type()}: ${message.text().slice(0, 160)}`); });
  const response = await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "networkidle" });
  const loaded = await state(page);
  const html = await page.content();
  await page.locator('a[href*="/dive"]').first().click();
  await page.waitForURL(url => url.pathname.includes("/dive"));
  await page.waitForTimeout(1800);
  const dive = await state(page);
  await page.locator('a[href^="/films/the-truman-show"]').first().click();
  await page.waitForTimeout(3800);
  const back = await state(page);
  await page.locator("a.brand").first().click();
  await page.waitForTimeout(2500);
  const home = await state(page);
  console.log(`run ${index}: status ${response.status()}, html tag has attribute: ${/<html[^>]*data-scroll-behavior="smooth"/.test(html)}; loaded ${loaded.attribute}/${loaded.css} y ${loaded.y}; dive ${dive.attribute} y ${dive.y}/${dive.max}; back ${back.attribute} y ${back.y}/${back.max}; home ${home.attribute} y ${home.y}/${home.max}; problems: ${problems.length ? problems.join(" | ") : "none"}`);
  await context.close();
}
await browser.close();
