import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w10-og-icon-mockups';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 2400, height: 1200 }, deviceScaleFactor: 1 });
await page.goto('file://' + dir + '/og-mock.html', { waitUntil: 'load' });
await page.waitForTimeout(400);
for (const [id, out, w, h] of [
  ['og', 'og-mock-1200x630.png', 1200, 630],
  ['apple', 'apple-icon-mock-1024.png', 1024, 1024],
]) {
  const el = page.locator('#' + id);
  await el.screenshot({ path: `${dir}/${out}` });
  console.log('SHOT', out);
}
const mini = page.locator('.mini');
await mini.screenshot({ path: `${dir}/apple-icon-previews.png` });
console.log('SHOT previews');
await browser.close();
