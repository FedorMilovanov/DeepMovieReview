import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const src = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w10-og-icon-mockups';
const out = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w15-og-icon-final';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
// 1200x630 OG
let page = await browser.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 1 });
await page.goto('file://' + src + '/og-mock.html', { waitUntil: 'load' });
await page.waitForTimeout(400);
await page.locator('#og').screenshot({ path: `${out}/og-home-movie.png` });
console.log('OG 1200x630');
// 1024 master + 180 apple-touch-icon
await page.locator('#apple').screenshot({ path: `${out}/apple-icon-movie-1024.png` });
console.log('ICON 1024');
await page.close();
page = await browser.newPage({ viewport: { width: 260, height: 260 }, deviceScaleFactor: 1 });
await page.goto('file://' + src + '/og-mock.html', { waitUntil: 'load' });
await page.waitForTimeout(400);
await page.locator('.mini .sq180').screenshot({ path: `${out}/apple-touch-icon-180.png` });
console.log('ICON 180');
await browser.close();
