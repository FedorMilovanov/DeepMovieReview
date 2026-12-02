import { writeFileSync } from "node:fs";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 320, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark" });
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:3919/", { waitUntil: "load" });
await page.waitForTimeout(2000);
await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
await page.mouse.move(2, 2); await page.waitForTimeout(500);
await page.evaluate(() => { for (const sheet of [...document.styleSheets]) { let rules; try { rules = sheet.cssRules; } catch { continue; } for (let i = rules.length - 1; i >= 0; i--) { const r = rules[i]; if (r.selectorText && r.selectorText.includes(".coverReelTrack:has(")) sheet.deleteRule(i); } } });
await page.addStyleTag({ content: ".coverReelTrack:focus-within{margin-inline:-5px;padding-inline:5px;scroll-padding-inline:5px;}" });
await page.waitForTimeout(300);
let tabs = 0;
while (tabs < 90) { await page.keyboard.press("Tab"); tabs++; if (await page.evaluate(() => document.activeElement?.classList.contains("coverReelLink"))) break; }
await page.waitForTimeout(600);
await page.locator(".coverReelTrack").scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
const box = await page.evaluate(() => { const l = document.querySelector(".coverReelLink").getBoundingClientRect(); return { x: Math.max(0, l.left - 12), y: Math.max(0, l.top - 12) }; });
const full = PNG.sync.read(await page.screenshot());
const x0 = Math.round(box.x * 2), y0 = Math.round(box.y * 2), w = 120, h = Math.min(240, full.height - y0);
const crop = new PNG({ width: w, height: h });
PNG.bitblt(full, crop, x0, y0, w, h, 0, 0);
const dir = "/home/user/DeepMovieReview/docs/supermax/AUDITS/evidence/round62/crops";
writeFileSync(`${dir}/320-left-ring-fallback.png`, PNG.sync.write(crop));
const big = new PNG({ width: w * 4, height: h });
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const si = (w * y + x) << 2; for (let k = 0; k < 4; k++) { const di = (w * 4 * y + x * 4 + k) << 2; crop.data.copy(big.data, di, si, si + 4); } }
writeFileSync(`${dir}/320-left-ring-fallback-x4.png`, PNG.sync.write(big));
console.log("fallback shot written");
await browser.close();
