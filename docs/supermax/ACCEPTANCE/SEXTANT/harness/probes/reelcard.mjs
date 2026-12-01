import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
for (const vw of [430, 414, 390, 375, 360, 320]) for (const [label, port] of [['iris-r1.2', 4112], ['gm02-2c39750', 4111]]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 800 } }); const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.waitForTimeout(800);
  const r = await page.evaluate(() => { const lis = [...document.querySelectorAll('.coverReelTrack > li')]; const a = lis[0].querySelector('.coverReelLink'); const b = (x) => x.getBoundingClientRect(); const gap = lis[1] ? Math.round(b(lis[1]).left - b(lis[0]).right) : null; const overlap = lis[1] ? Math.round(b(a).right - b(lis[1]).left) : null; return { liW: Math.round(b(lis[0]).width), cardW: Math.round(b(a).width), cardH: Math.round(b(a).height), cellGap: gap, cardOverNext: overlap, trackW: Math.round(b(document.querySelector('.coverReelTrack')).width), trackOverflowX: document.querySelector('.coverReelTrack').scrollWidth > document.querySelector('.coverReelTrack').clientWidth }; });
  console.log(`${vw} ${label.padEnd(14)}`, JSON.stringify(r));
  if (vw === 360) { await page.evaluate(() => document.querySelector('.coverReel').scrollIntoView({ block: 'start' })); await page.waitForTimeout(300); const li = await page.evaluate(() => { const r = document.querySelector('.coverReelTrack > li').getBoundingClientRect(); return { x: Math.max(0, r.left - 10), y: Math.max(0, r.top - 10), width: Math.min(360, Math.round(r.width) + 80), height: Math.round(r.height) + 20 }; }); await page.screenshot({ path: `/tmp/acc/sign3/spill-360-${label}.png`, clip: li }); }
  await ctx.close();
}
await browser.close();
