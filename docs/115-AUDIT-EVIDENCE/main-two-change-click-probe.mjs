// Probe: the two-change copy's instant scroll at :334 and the audit's next mouse
// click (:365, a real mouse click on the contents trigger) at both widths.
// It repeats the audit's own steps from :292 to :367 with the copy's :334-335
// (scrollIntoView({ block: 'center', behavior: 'instant' }) and
// focus({ preventScroll: true })) and the product's smooth scrolling left on,
// and records whether the click opens the contents panel, whether the trigger
// moves under the pointer, and how far the click moved the article.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const iterations = Number(process.env.ITERATIONS ?? 10);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
for (const width of [1440, 390]) {
  let opened = 0;
  let worstMove = 0;
  const rows = [];
  for (let n = 1; n <= iterations; n++) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "ru-RU" });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(`${base}/films/the-truman-show?spoilers=full`);
    await page.waitForLoadState("networkidle");
    await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
    const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
    const sectionCount = await page.locator(".articleSection").count();
    for (const index of [sectionCount - 1, 0]) {
      const section = page.locator(".articleSection").nth(index);
      const id = await section.getAttribute("id");
      await section.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
      await page.waitForFunction(id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute('aria-current') === 'location', id);
    }
    const verdict = page.locator("#article-verdict .articleQualifications");
    await verdict.locator("summary").evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await verdict.locator("summary").evaluate(el => el.focus({ preventScroll: true }));
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.locator(".articleSection").last().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.waitForFunction(() => document.querySelector('.readingOutlinePanel a:last-child')?.getAttribute('aria-current') === 'location');
    const readingPosition = await page.evaluate(() => scrollY);
    await outline.evaluate(el => el.focus({ preventScroll: true }));
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      window.__events = [];
      const trigger = document.querySelector(".readingOutlineTrigger");
      for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        document.addEventListener(type, event => {
          const rect = trigger.getBoundingClientRect();
          window.__events.push({ type, target: event.target instanceof Element ? String(event.target.className || event.target.tagName) : String(event.target),
            scrollY, x: event.clientX, y: event.clientY, top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right });
        }, true);
      }
    });
    const triggerBox = await outline.boundingBox();
    await page.mouse.click(triggerBox.x + triggerBox.width / 2, triggerBox.y + triggerBox.height / 2);
    let ok = false;
    try {
      await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true', null, { timeout: 3000 });
      ok = true;
    } catch {
      ok = false;
    }
    const afterClick = await page.evaluate(() => scrollY);
    const events = await page.evaluate(() => window.__events);
    const tops = events.map(event => event.top);
    const moved = tops.length ? Math.max(...tops) - Math.min(...tops) : null;
    if (ok) opened += 1;
    if (moved !== null && moved > worstMove) worstMove = moved;
    const row = { n, opened: ok, readingPosition, afterClick, moved: Math.abs(afterClick - readingPosition), triggerBox, events };
    if (!ok || moved > 0 || row.moved > 3) rows.push(row);
    await context.close();
  }
  console.log(`[two-change-click] width ${width}: click opened the panel ${opened}/${iterations}; largest trigger movement under the pointer ${worstMove} px`);
  for (const row of rows) console.log(`[two-change-click] ${JSON.stringify(row)}`);
}
await browser.close();
