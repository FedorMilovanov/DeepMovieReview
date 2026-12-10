import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w15-og-icon-final';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
page.on('pageerror', e => errors.push(e.message));

// 1) главная: description в head (двойная точка) + видимое имя
await page.goto('http://127.0.0.1:3232/', { waitUntil: 'load' });
await page.waitForTimeout(800);
const home = await page.evaluate(() => ({
  desc: document.querySelector('meta[name="description"]')?.content || null,
  title: document.title,
  causticsInBody: document.body.innerText.includes('CAUSTICS') || document.body.innerText.includes('Caustics') || document.body.innerText.includes('Caustics'.toUpperCase()),
}));
console.log('HOME=' + JSON.stringify(home));

// 2) статья: byline + diveEyebrow
await page.goto('http://127.0.0.1:3232/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(1000);
const art = await page.evaluate(() => {
  const by = document.querySelector('.articleByline');
  const ey = document.querySelector('.diveEyebrow');
  return {
    byline: by ? by.innerText : null,
    eyebrowText: ey ? ey.innerText : null,
    eyebrowVisible: ey ? getComputedStyle(ey).display !== 'none' : null,
    causticsCount: (document.body.innerText.match(/caustics/gi) || []).length,
  };
});
console.log('ART=' + JSON.stringify(art));
if (art.byline && art.byline.toLowerCase().includes('caustics')) {
  await page.evaluate(() => document.querySelector('.articleByline').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => { const b = document.querySelector('.articleByline').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await page.screenshot({ path: `${dir}/residue-byline-390.png`, clip: { x: 0, y: Math.max(0, r.y - 50), width: 390, height: 130 } });
  console.log('SHOT byline');
}
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
