import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w12-gm02-repro';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:3228/', { waitUntil: 'load' });
await page.waitForTimeout(2500); // дать карусели/видео осесть
const probe = await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  if (!a) return null;
  a.scrollIntoView({ block: 'center' });
  return true;
});
await page.waitForTimeout(1000);
const info = await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  const b = a.getBoundingClientRect();
  const vids = [...a.querySelectorAll('video')].map(v => ({ rw: v.getBoundingClientRect().width, rh: v.getBoundingClientRect().height, paused: v.paused, cur: v.currentTime }));
  return { x: b.x, y: b.y, w: b.width, h: b.height, vids };
});
console.log('CARD390=' + JSON.stringify(info));
await page.screenshot({ path: `${dir}/gm02-card-390-dpr2.png`, clip: { x: info.x, y: info.y, width: info.w, height: info.h } });
await page.screenshot({ path: `${dir}/gm02-bottom-390-dpr2.png`, clip: { x: info.x, y: info.y + info.h - 50, width: info.w, height: 50 } });
console.log('SHOT 390 OK');
await browser.close();
