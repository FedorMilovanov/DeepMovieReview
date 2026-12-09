import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w12-gm02-repro';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://127.0.0.1:3228/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
// ищем карточку Трумана в cover reel
const info = await page.evaluate(() => {
  const links = [...document.querySelectorAll('a')].filter(a => (a.getAttribute('href') || '').includes('truman'));
  const out = [];
  links.forEach(a => {
    const r = a.getBoundingClientRect();
    if (r.width > 100 && r.height > 100 && r.top > -100 && r.top < 2000) out.push({ href: a.getAttribute('href'), x: r.x, y: r.y, w: r.width, h: r.height });
  });
  return out.slice(0, 4);
});
console.log('CARDS=' + JSON.stringify(info));
if (info.length) {
  const c = info[0];
  // вся карточка
  await page.screenshot({ path: `${dir}/gm02-card-dpr2.png`, clip: { x: c.x, y: c.y, width: c.w, height: c.h } });
  // нижняя кромка крупно (нижние 60px карточки, полная ширина)
  await page.screenshot({ path: `${dir}/gm02-bottom-edge-dpr2.png`, clip: { x: c.x, y: c.y + c.h - 60, width: c.w, height: 60 } });
  console.log('SHOT card + bottom-edge');
}
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
