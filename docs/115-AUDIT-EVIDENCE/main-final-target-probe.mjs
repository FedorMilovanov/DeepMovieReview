// Why does the audit's final scrollIntoView land on 46610.6 with the summary's
// focus scroll and on 46576.6 with an instant scroll + focus({preventScroll})?
// Replays both variants on the exact main tree and reads the layout right
// before the final scroll. Read-only: the product tree is untouched.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });

const measure = page => page.evaluate(() => {
  const sections = [...document.querySelectorAll(".articleSection")];
  const last = sections[sections.length - 1];
  const prev = sections[sections.length - 2];
  const first = sections[0];
  const top = el => el ? Math.round((el.getBoundingClientRect().top + scrollY) * 1000) / 1000 : null;
  const cs = getComputedStyle(last);
  const header = document.querySelector(".siteHeader");
  const details = document.querySelector("#article-verdict .articleQualifications");
  return {
    scrollY: Math.round(scrollY * 1000) / 1000,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight,
    lastDocTop: top(last), prevDocTop: top(prev), firstDocTop: top(first),
    lastMargin: cs.scrollMarginBlockStart || cs.scrollMarginTop,
    htmlPadding: getComputedStyle(document.documentElement).scrollPaddingTop,
    headerH: header ? Math.round(header.getBoundingClientRect().height * 1000) / 1000 : null,
    detailsOpen: details?.open ?? null,
    detailsH: details ? Math.round(details.getBoundingClientRect().height * 1000) / 1000 : null,
    detailsDocTop: top(details),
    active: document.querySelector('.readingOutlinePanel a[aria-current="location"]')?.getAttribute("href") ?? null,
  };
});

for (const variant of ["focus-scroll", "instant-plus-prevent"]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 30000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled, null, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  const outline = page.locator(".readingOutlineTrigger");
  const sectionCount = await page.locator(".articleSection").count();
  const before = await measure(page);

  await page.setViewportSize({ width: 900, height: 320 });
  for (const index of [sectionCount - 1, Math.floor(sectionCount / 2), 0]) {
    const section = page.locator(".articleSection").nth(index);
    const id = await section.getAttribute("id");
    await section.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.waitForFunction(id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute("aria-current") === "location", id);
  }
  if (variant === "focus-scroll") {
    await outline.focus();
  } else {
    await outline.evaluate(el => el.focus({ preventScroll: true }));
  }
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".readingOutlineTrigger")?.getAttribute("aria-expanded") === "true");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 900 });

  const summary = page.locator("#article-verdict .articleQualifications summary");
  if (variant === "focus-scroll") {
    await summary.focus();
  } else {
    await summary.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await summary.evaluate(el => el.focus({ preventScroll: true }));
  }
  const afterFocus = await measure(page);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("#article-verdict .articleQualifications").open);
  const opened = await measure(page);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector("#article-verdict .articleQualifications").open);
  const closed = await measure(page);

  await page.locator(".articleSection").last().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
  const final = await measure(page);
  await page.waitForFunction(() => document.querySelector(".readingOutlinePanel a:last-child")?.getAttribute("aria-current") === "location");
  const settled = await measure(page);
  console.log(JSON.stringify({ variant, before, afterFocus, opened, closed, final, settled }));
  await context.close();
}
await browser.close();
