// Which rule moves the verdict by 34 px? Measure the verdict's document offset
// at the top of the article and at the bottom under four variants, and bucket
// the elements whose document offset differs between the two states.
//   node reveal-attribution-probe.mjs
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const variants = [
  { name: "default", reducedMotion: "no-preference", css: "" },
  { name: "reduce", reducedMotion: "reduce", css: "" },
  { name: "no-section-reveal", reducedMotion: "no-preference", css: ".sectionRule { animation: none !important; }" },
  { name: "no-figure-in", reducedMotion: "no-preference", css: ".articleIllustration { animation: none !important; }" },
];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const settle = page => page.evaluate(() => new Promise(resolve => {
  let timer = 0;
  const finish = () => { window.removeEventListener("scroll", onScroll); setTimeout(resolve, 150); };
  const onScroll = () => { clearTimeout(timer); timer = setTimeout(finish, 150); };
  window.addEventListener("scroll", onScroll, { passive: true });
  timer = setTimeout(finish, 150);
}));
const snapshot = (page, key) => page.evaluate(key => {
  const verdict = document.querySelector("#article-verdict");
  const rect = verdict.getBoundingClientRect();
  const tops = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.position === "fixed" || cs.position === "sticky") continue;
    const r = el.getBoundingClientRect();
    tops.push([el, r.top + scrollY]);
  }
  window[key] = tops;
  return { scrollY: Math.round(scrollY), verdictTop: Math.round((rect.top + scrollY) * 10) / 10, transform: getComputedStyle(verdict).transform,
    animations: verdict.getAnimations().map(a => `${a.animationName ?? a.constructor.name}:${a.playState}`).join(",") || "none" };
}, key);
for (const variant of variants) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU", reducedMotion: variant.reducedMotion });
  const page = await context.newPage();
  await page.goto(`${base}/films/the-truman-show?spoilers=full`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
  if (variant.css) await page.addStyleTag({ content: variant.css });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await settle(page);
  const a = await snapshot(page, "__a");
  await page.locator(".articleSection").last().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await settle(page);
  const b = await snapshot(page, "__b");
  const histogram = await page.evaluate(() => {
    const scrollDelta = scrollY - 0;
    const buckets = {};
    for (const [el, topA] of window.__a) {
      const delta = Math.round((el.getBoundingClientRect().top + scrollY - topA) * 10) / 10;
      if (Math.abs(delta) < 1 || Math.abs(delta - scrollDelta) < 1) continue;
      buckets[delta] = (buckets[delta] ?? 0) + 1;
    }
    return buckets;
  });
  const buckets = Object.entries(histogram).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([delta, count]) => `${delta}px×${count}`).join(", ") || "none";
  console.log(`${variant.name.padEnd(18)} verdictTop ${a.verdictTop} -> ${b.verdictTop} (Δ ${Math.round((b.verdictTop - a.verdictTop) * 10) / 10})  transform top: ${a.transform} bottom: ${b.transform}  animations: ${a.animations} -> ${b.animations}  moved elements: ${buckets}`);
  await context.close();
}
await browser.close();
