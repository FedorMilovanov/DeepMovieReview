import { chromium } from "playwright-core";
const base = process.env.BASE_URL;
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--no-zygote","--disable-gpu","--disable-dev-shm-usage"] });
async function run({ width, saveData, label }) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: saveData ? { "Save-Data": "on" } : {} });
  const page = await ctx.newPage();
  if (saveData) await page.addInitScript(() => { Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g", addEventListener(){}, removeEventListener(){} }, configurable: true }); });
  const mp4 = []; page.on("request", r => { if (/\.mp4(\?|$)/.test(r.url())) mp4.push(r.url()); });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelectorAll(".coverReelTrack li").length >= 2, null, { timeout: 5000 }).catch(() => {});
  const cards = await page.$$eval(".coverReelTrack li", els => els.length);
  const next = await page.$('button[aria-label*="Следующая"], button[aria-label*="след"], .coverReelNav button:last-of-type');
  const info = await page.evaluate(() => { const t = document.querySelector(".coverReelTrack"); return { cw: t?.clientWidth, sw: t?.scrollWidth }; });
  const disabledBefore = next ? await next.isDisabled() : null;
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await page.waitForTimeout(100);
  const disabledAfterResize = next ? await next.isDisabled() : null;
  // scroll reel into view and wait for any media
  await page.evaluate(() => document.querySelector(".coverReelTrack")?.scrollIntoView());
  await page.waitForTimeout(2500);
  const videoSrc = await page.$$eval(".coverReelTrack video", vs => vs.map(v => ({ src: v.getAttribute("src"), cur: v.currentSrc, srcs: v.querySelectorAll("source").length })));
  console.log(JSON.stringify({ label, width, saveData, cards, overflow: info, nextDisabledBefore: disabledBefore, nextDisabledAfterResize: disabledAfterResize, mp4Requests: mp4.length, videos: videoSrc }));
  await ctx.close();
}
for (const width of [390, 1440]) { await run({ width, saveData: false, label: "default" }); await run({ width, saveData: true, label: "save-data" }); }
await browser.close();
