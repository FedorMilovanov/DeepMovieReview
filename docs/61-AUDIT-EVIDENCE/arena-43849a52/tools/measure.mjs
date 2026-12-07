import { chromium } from "/home/user/DeepMovieReview/.audit/candidate/node_modules/playwright-core/index.mjs";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 768, height: 900 }, reducedMotion: "reduce" });
const page = await context.newPage();
await page.goto("http://127.0.0.1:3219/", { waitUntil: "networkidle" });
await page.evaluate(async () => {
  await document.fonts.ready;
  for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
  window.scrollTo(0, 0);
});
await page.waitForTimeout(500);
const info = await page.evaluate(() => {
  const pick = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { cls: el.className, fontSize: cs.fontSize, fontFamily: cs.fontFamily.slice(0, 60), transform: cs.transform, rootFont: getComputedStyle(document.documentElement).fontSize, rectW: Math.round(el.getBoundingClientRect().width) };
  };
  const h1 = document.querySelector("h1");
  const lede = document.querySelector("h1 + p") ?? document.querySelector("main p");
  return { h1: pick(h1), lede: pick(lede), body: pick(document.body) };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
