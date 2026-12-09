// Probe: does the audit's spoiler-option click (accessibility-audit.mjs:447)
// still activate the link when the page's smooth scrolling is switched off?
// It repeats the audit's own steps around the appendix (accessibility-audit.mjs
// :401-447) with main-style-preload.mjs loaded: STYLING=1 injects
// html { scroll-behavior: auto !important }, STYLING=0 is the product default.
// For every iteration it records whether the section count dropped and, when it
// did not, what the mouse events hit.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const iterations = Number(process.env.ITERATIONS ?? 10);
const styling = process.env.STYLING !== "0";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
let navigatedCount = 0;
for (let n = 1; n <= iterations; n++) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`);
  await page.waitForLoadState("networkidle");
  const sectionCount = await page.locator(".articleSection").count();
  // The audit reaches the link with the contents panel open (accessibility-audit.mjs:385-399).
  const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
  await outline.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
  const link = page.locator(".articleOutline a").first();
  await link.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => {
    const section = document.getElementById(location.hash.slice(1));
    const heading = section?.querySelector("h2");
    if (!heading) return false;
    const top = heading.getBoundingClientRect().top;
    return top >= document.querySelector(".siteHeader").getBoundingClientRect().bottom - 1 && top < innerHeight;
  });
  const measurements = page.locator("#truman-article-craft-windows");
  await measurements.locator(":scope > summary").focus();
  await page.keyboard.press("Enter");
  const viewport = measurements.locator(".articleTableViewport").first();
  const cell = viewport.locator("td").first();
  const originalCell = await cell.evaluate(el => ({ text: el.textContent, whiteSpace: el.style.getPropertyValue("white-space"), priority: el.style.getPropertyPriority("white-space") }));
  await cell.evaluate(el => { el.textContent = "1234567890".repeat(30); el.style.setProperty("white-space", "nowrap"); });
  await page.mouse.click(1, 100);
  await viewport.focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => document.querySelector(".articleTableViewport").scrollLeft > 0);
  await cell.evaluate((el, original) => {
    el.textContent = original.text;
    if (original.whiteSpace) el.style.setProperty("white-space", original.whiteSpace, original.priority);
    else el.style.removeProperty("white-space");
  }, originalCell);
  const appendix = page.locator(".filmReadingAppendix");
  await appendix.locator(":scope > summary").focus();
  await page.keyboard.press("Enter");
  await page.evaluate(() => {
    window.__events = [];
    const describe = el => {
      if (!(el instanceof Element)) return String(el);
      const named = el.closest("a, summary, button");
      const classes = String(el.className ?? "").trim().split(/\s+/).filter(Boolean).join(".");
      const owner = named && named !== el ? ` < ${named.tagName.toLowerCase()}.${String(named.className ?? "").trim().split(/\s+/)[0]}` : "";
      return `${el.tagName.toLowerCase()}${classes ? `.${classes}` : ""}${owner}`;
    };
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      document.addEventListener(type, event => {
        const option = document.querySelector(".filmReadingAppendix .spoilerOption");
        const rect = option?.getBoundingClientRect();
        window.__events.push({ type, target: describe(event.target), scrollY, x: event.clientX, y: event.clientY,
          optionTop: rect?.top ?? null, optionBottom: rect?.bottom ?? null, defaultPrevented: event.defaultPrevented });
      }, true);
    }
  });
  const option = appendix.locator(".spoilerOption").first();
  const before = await option.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, scrollY, href: el.getAttribute("href") };
  });
  await option.click();
  let navigated = false;
  try {
    await page.waitForFunction(count => document.querySelectorAll(".articleSection").length < count, sectionCount, { timeout: 4000 });
    navigated = true;
  } catch {
    navigated = false;
  }
  if (navigated) navigatedCount += 1;
  const events = navigated ? null : await page.evaluate(() => window.__events ?? null);
  const after = await page.evaluate(() => ({ url: location.href, count: document.querySelectorAll(".articleSection").length, scrollY }));
  console.log(`[spoiler-click] ${JSON.stringify({ n, styling, navigated, sectionCount, before, after, events })}`);
  await context.close();
}
console.log(`[spoiler-click] summary styling=${styling ? "auto" : "smooth"} navigated=${navigatedCount}/${iterations}`);
await browser.close();
