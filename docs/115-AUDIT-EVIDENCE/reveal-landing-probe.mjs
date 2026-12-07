// The 34 px: `.sectionRule` has a scroll-driven reveal (translateY(34px) at
// entry 0% -> 0 at entry 42%, src/styles/optics/entrance.css). While the verdict
// is below the viewport it sits 34 px low, so a jump from afar aims 34 px low
// and the section settles 34 px above the nominal line once it is in view.
// Compare three landings with and without motion.
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const settle = page => page.evaluate(() => new Promise(resolve => {
  let timer = 0;
  const finish = () => { window.removeEventListener("scroll", onScroll); setTimeout(resolve, 200); };
  const onScroll = () => { clearTimeout(timer); timer = setTimeout(finish, 200); };
  window.addEventListener("scroll", onScroll, { passive: true });
  timer = setTimeout(finish, 200);
}));
const measure = page => page.evaluate(() => {
  const target = document.querySelector("#article-verdict");
  const cs = getComputedStyle(target);
  const expected = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(cs.scrollMarginBlockStart) || 0);
  const section = document.querySelector("#truman-article-verdict");
  return { top: Math.round(target.getBoundingClientRect().top * 10) / 10, expected, scrollY: Math.round(scrollY), transform: cs.transform,
    previousSectionTransform: section ? getComputedStyle(section).transform : null,
    animations: document.getAnimations().filter(a => a.effect?.target === target || a.effect?.target === section).map(a => ({ name: a.animationName, timeline: a.timeline?.constructor?.name, range: a.effect?.getTiming?.().range ?? null, progress: a.effect?.getComputedTiming?.().progress })) };
});
for (const motion of ["no-preference", "reduce"]) {
  for (const scenario of ["cold deep link", "outline click"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU", reducedMotion: motion });
    const page = await context.newPage();
    const hash = scenario === "cold deep link" ? "#article-verdict" : "";
    await page.goto(`${base}/films/the-truman-show?spoilers=full${hash}`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    if (scenario === "cold deep link") {
      await page.waitForFunction(() => document.documentElement.dataset.readerAnchor === "settled", null, { timeout: 10000 });
    } else {
      await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
      const trigger = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
      await trigger.evaluate(el => el.focus({ preventScroll: true }));
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector(".readingOutlineTrigger")?.getAttribute("aria-expanded") === "true");
      await page.locator('.readingOutlinePanel a[href="#article-verdict"]').evaluate(el => el.click());
    }
    await settle(page);
    await page.waitForTimeout(300);
    console.log(`${motion.padEnd(13)} ${scenario.padEnd(15)} ${JSON.stringify(await measure(page))}`);
    await context.close();
  }
}
await browser.close();
