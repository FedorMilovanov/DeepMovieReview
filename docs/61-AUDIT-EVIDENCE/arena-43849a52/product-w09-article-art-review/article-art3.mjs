import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w09-article-art-review';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:3229/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(1500); // дать отработать scroll-восстановлению

async function scrollShot(name, sel) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const y = await page.evaluate((s) => {
      const el = [...document.querySelectorAll('h2, h3, details, [class*="Gate"], [class*="gate"]')]
        .find(e => s.split('|').some(k => (e.innerText || '').includes(k) || (e.id || '').includes(k)));
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const target = window.scrollY + r.top - 100;
      window.scrollTo(0, target);
      return window.scrollY;
    }, sel);
    await page.waitForTimeout(500);
    const now = await page.evaluate(() => window.scrollY);
    if (y !== null && Math.abs(now - y) < 60) {
      await page.screenshot({ path: `${dir}/art390-${name}.png` });
      console.log('SHOT', name, 'scrollY=' + now);
      return;
    }
    console.log('RETRY', name, 'wanted=' + y, 'got=' + now);
  }
  console.log('FAIL', name);
}
await scrollShot('gate', 'Продолжить чтение');
await scrollShot('appendix', 'Приложение: сцены');
await browser.close();
