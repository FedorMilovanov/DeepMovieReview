// Pixel metric: do video pixels appear OUTSIDE the rounded corners of the reel card while hovered? Chromium-only, DPR 4.
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const require = createRequire('/home/user/DeepMovieReview/package.json'); const sharp = require('sharp');
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const out = '/tmp/acc/hover4'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'] });
const DPR = 4, M = 12; // css px margin around the card
for (const [label, port] of process.argv.slice(2).map((a) => a.split(':'))) for (const vw of [1440, 390]) for (const hover of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, deviceScaleFactor: DPR }); const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await page.evaluate(() => document.querySelector('.coverReel').scrollIntoView({ block: 'start' })); await page.waitForFunction(() => [...document.querySelectorAll('.coverReelTrack img')].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  const li = page.locator('.coverReelTrack > li').first(); await li.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  const link = li.locator('.coverReelLink').first(); const box = await link.boundingBox(); const radius = await link.evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0);
  if (hover) { await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5); await page.waitForTimeout(1800); } else { await page.mouse.move(2, 2); await page.waitForTimeout(300); }
  const clip = { x: Math.max(0, box.x - M), y: Math.max(0, box.y - M), width: box.width + 2 * M, height: box.height + 2 * M };
  const f = path.join(out, `c-${vw}-${label}-${hover ? 'hover' : 'idle'}.png`); await page.screenshot({ path: f, clip });
  const { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height, ch = info.channels;
  const px = (x, y) => { const i = (y * W + x) * ch; return [data[i], data[i + 1], data[i + 2]]; };
  const bg = px(2, 2); // page background in the margin (top-left outside the card)
  const cardX = Math.round((box.x - clip.x) * DPR), cardY = Math.round((box.y - clip.y) * DPR), cardW = Math.round(box.width * DPR), cardH = Math.round(box.height * DPR), r = radius * DPR;
  // corner squares outside the quarter-circle: pixels with distance from the corner-centre > r
  const corner = (cx, cy, ox, oy) => { let n = 0, leak = 0, maxDiff = 0; for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) { const dx = x - (ox ? 0 : r), dy = y - (oy ? 0 : r); if (Math.hypot(dx, dy) <= r + 0.5) continue; const X = cx + (ox ? x : -x), Y = cy + (oy ? y : -y); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const p = px(X, Y); const diff = Math.max(Math.abs(p[0] - bg[0]), Math.abs(p[1] - bg[1]), Math.abs(p[2] - bg[2])); n++; if (diff > 24) leak++; if (diff > maxDiff) maxDiff = diff; } return { n, leak, maxDiff }; };
  const corners = { tl: corner(cardX, cardY, 0, 0), tr: corner(cardX + cardW - 1, cardY, 1, 0), bl: corner(cardX, cardY + cardH - 1, 0, 1), br: corner(cardX + cardW - 1, cardY + cardH - 1, 1, 1) };
  const v = await link.evaluate((e) => { const v = e.querySelector('video'); return v ? { playing: !v.paused, opacity: getComputedStyle(v).opacity, transform: getComputedStyle(v).transform, ready: v.readyState } : null; });
  console.log(`${label.padEnd(14)} ${vw} ${hover ? 'hover' : 'idle '} r=${radius} bg=${bg.join(',')} video=${JSON.stringify(v)} corners(outside-radius px: leak/n, maxDiff) TL ${corners.tl.leak}/${corners.tl.n},${corners.tl.maxDiff} TR ${corners.tr.leak}/${corners.tr.n},${corners.tr.maxDiff} BL ${corners.bl.leak}/${corners.bl.n},${corners.bl.maxDiff} BR ${corners.br.leak}/${corners.br.n},${corners.br.maxDiff}`);
  await ctx.close();
}
await browser.close();
