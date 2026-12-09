import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w12-gm02-repro';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:3228/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
const c = await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  if (!a) return null;
  a.scrollIntoView({ block: 'center' });
  return true;
});
await page.waitForTimeout(600);
const r = await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  const b = a.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
});
console.log('RECT=' + JSON.stringify(r));
await page.screenshot({ path: `${dir}/gm02-card-dpr2.png`, clip: { x: r.x, y: r.y, width: r.w, height: r.h } });
await page.screenshot({ path: `${dir}/gm02-bottom-edge-dpr2.png`, clip: { x: r.x, y: r.y + r.h - 70, width: r.w, height: 70 } });
console.log('SHOT OK');
await browser.close();
