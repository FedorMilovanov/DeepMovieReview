import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w07-movie-mark';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
for (const [name, dpr] of [['dpr1', 1], ['dpr2', 2]]) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: dpr });
  page.on('pageerror', e => errors.push(name + ':' + e.message));
  await page.goto('file://' + dir + '/mark-sheet.html', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/mark-realsize-${name}.png`, fullPage: true });
  console.log('SHOT', name);
  await page.close();
}
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
console.log('MARK_OK');
