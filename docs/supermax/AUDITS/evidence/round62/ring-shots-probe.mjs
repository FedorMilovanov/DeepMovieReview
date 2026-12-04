import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-")); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
for (const has of [true, false]) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3919/", { waitUntil: "load" });
  await page.waitForTimeout(2000);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2); await page.waitForTimeout(500);
  if (!has) { await page.addStyleTag({ content: ".coverReelTrack:has(.coverReelLink:focus-visible){margin-inline:0;padding-inline:0;scroll-padding-inline:0;}" }); await page.waitForTimeout(300); }
  let tabs = 0;
  while (tabs < 90) { await page.keyboard.press("Tab"); tabs++; if (await page.evaluate(() => document.activeElement?.classList.contains("coverReelLink"))) break; }
  await page.waitForTimeout(600);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const box = await page.evaluate(() => { const l = document.querySelector(".coverReelLink").getBoundingClientRect(); return { x: Math.max(0, l.left - 12), y: Math.max(0, l.top - 12), w: 60, h: Math.min(120, 720 - Math.max(0, l.top - 12)) }; });
  const full = PNG.sync.read(await page.screenshot());
  const x0 = Math.round(box.x * 2), y0 = Math.round(box.y * 2), w = Math.min(box.w * 2, full.width - x0), h = Math.min(box.h * 2, full.height - y0);
  const crop = new PNG({ width: w, height: h });
  PNG.bitblt(full, crop, x0, y0, w, h, 0, 0);
  writeFileSync(`${out}/320-left-ring-has${has}.png`, PNG.sync.write(crop));
  const big = new PNG({ width: w * 4, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const si = (w * y + x) << 2; for (let k = 0; k < 4; k++) { const di = (w * 4 * y + x * 4 + k) << 2; crop.data.copy(big.data, di, si, si + 4); } }
  writeFileSync(`${out}/320-left-ring-has${has}-x4.png`, PNG.sync.write(big));
  const facts = await page.evaluate(() => { const l = document.activeElement, t = document.querySelector(".coverReelTrack"), s = getComputedStyle(l), b = l.getBoundingClientRect(), tb = t.getBoundingClientRect(); const o = parseFloat(s.outlineOffset) || 0, w = parseFloat(s.outlineWidth) || 0; return { pad: getComputedStyle(t).paddingInlineStart, ringLeft: +(b.left - o - w).toFixed(2), trackLeft: +tb.left.toFixed(2), clipped: +Math.max(0, tb.left - (b.left - o - w)).toFixed(2) }; });
  console.log(`320 has=${has}:`, JSON.stringify(facts));
  await ctx.close();
}
await browser.close();
