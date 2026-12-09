import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w09-article-art-review';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:3229/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(1500);
const pos = await page.evaluate(() => {
  const el = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && (e.textContent || '').includes('Продолжить чтение'));
  if (!el) return null;
  const target = el.closest('section, div, details') || el;
  return window.scrollY + target.getBoundingClientRect().top;
});
console.log('GATE_ABS=' + pos);
if (pos) {
  await page.evaluate((p) => window.scrollTo(0, p - 120), pos);
  await page.waitForTimeout(800);
  await page.evaluate((p) => window.scrollTo(0, p - 120), pos);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/art390-gate.png` });
  console.log('SHOT gate scrollY=' + await page.evaluate(() => window.scrollY));
}
await browser.close();
