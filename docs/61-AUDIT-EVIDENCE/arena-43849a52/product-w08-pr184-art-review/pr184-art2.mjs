import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w08-pr184-art-review';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
// 1) шапка страницы фильма на 320 (там же триггер «Разделы» на маршруте статьи)
let page = await browser.newPage({ viewport: { width: 320, height: 800 }, deviceScaleFactor: 2 });
page.on('pageerror', e => errors.push('320:' + e.message));
await page.goto('http://127.0.0.1:3228/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(600);
await page.screenshot({ path: `${dir}/pr184-article-320.png`, clip: { x: 0, y: 0, width: 320, height: 130 } });
console.log('SHOT article-320');
await page.close();
// 2) подпись (byline) на 390 — ищу «Caustics» в видимом тексте
page = await browser.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
page.on('pageerror', e => errors.push('390:' + e.message));
await page.goto('http://127.0.0.1:3228/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(600);
const probe = await page.evaluate(() => {
  const el = document.querySelector('.articleByline');
  const vis = el ? (el.innerText || '') : null;
  const all = document.body.innerText;
  return {
    byline: vis,
    bylineRect: el ? JSON.parse(JSON.stringify(el.getBoundingClientRect())) : null,
    causticsVisible: all.includes('Caustics') || all.includes('Caustics'),
  };
});
console.log('BYLINE=' + JSON.stringify(probe));
if (probe.bylineRect) {
  const r = probe.bylineRect;
  await page.screenshot({ path: `${dir}/pr184-byline-390.png`, clip: { x: 0, y: Math.max(0, r.y - 70), width: 390, height: 160 } });
  console.log('SHOT byline-390');
}
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
