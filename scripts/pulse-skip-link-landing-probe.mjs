import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800 });
  const page = await ctx.newPage();
  // (a) direct load with #main
  await page.goto("about:blank"); await page.goto("http://127.0.0.1:3411/films/the-truman-show#main", { waitUntil: "load" }); await page.waitForTimeout(500);
  const a = await page.evaluate(() => ({ mainTop: Math.round(document.getElementById("main").getBoundingClientRect().top), hdr: Math.round(document.querySelector("header.siteHeader").getBoundingClientRect().bottom), y: Math.round(scrollY) }));
  // (b) real skip-link use: load, scroll down, Tab to skip link, Enter
  await page.goto("about:blank"); await page.goto("http://127.0.0.1:3411/films/the-truman-show", { waitUntil: "load" });
  await page.evaluate(() => scrollTo(0, 1500)); await page.waitForTimeout(200);
  await page.keyboard.press("Tab"); const focused = await page.evaluate(() => document.activeElement?.className);
  await page.keyboard.press("Enter"); await page.waitForTimeout(600);
  const b = await page.evaluate(() => ({ mainTop: Math.round(document.getElementById("main").getBoundingClientRect().top), hdr: Math.round(document.querySelector("header.siteHeader").getBoundingClientRect().bottom), y: Math.round(scrollY), active: document.activeElement?.tagName }));
  console.log(`${w}: load #main → main top ${a.mainTop}px (header bottom ${a.hdr}, scrollY ${a.y}) | skip-link (focused ${focused}) Enter → main top ${b.mainTop}px (header bottom ${b.hdr}, scrollY ${b.y}, focus ${b.active})`);
  await ctx.close();
}
await browser.close();
