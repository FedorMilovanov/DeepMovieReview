import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 820, height: 900 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:3228/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  if (a) a.scrollIntoView({ block: 'center' });
});
await page.waitForTimeout(600);
const r = await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  const b = a.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
});
await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
await page.waitForTimeout(700);
await page.screenshot({ path: '/tmp/gm02-stat/stat-hover-card-820.png', clip: { x: r.x, y: r.y, width: r.w, height: r.h } });
console.log('SHOT hover card (без подъёма, zoom 1.025)');
await browser.close();
