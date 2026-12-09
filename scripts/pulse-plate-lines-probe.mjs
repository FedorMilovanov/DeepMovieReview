import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--no-zygote","--disable-gpu"] });
for (const block of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } }); const page = await ctx.newPage();
  if (block) await page.route(/\.(woff2?|ttf)(\?|$)|fonts\.gstatic|fonts\.googleapis/, r => r.abort());
  await page.goto(process.env.BASE_URL + "/films/the-truman-show", { waitUntil: "networkidle" }); await page.waitForTimeout(800);
  const r = await page.evaluate(() => [...document.querySelectorAll(".articleHeader, .articleHeader > *, .filmEntryPlateCopy, .filmEntryPlateQuestion, .filmEntryPlateKicker, .filmEntryPlateMeta")].map(e => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return `${e.className} h=${Math.round(b.height)} w=${Math.round(b.width)} font=${cs.fontFamily.slice(0,40)} size=${cs.fontSize} lines≈${Math.round(b.height/parseFloat(cs.lineHeight))}`; }));
  console.log(block ? "FALLBACK (webfonts blocked)" : "WEBFONTS", "\n  " + r.join("\n  ")); await ctx.close();
}
await browser.close();
