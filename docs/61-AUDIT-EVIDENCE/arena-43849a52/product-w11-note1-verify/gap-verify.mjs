import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w11-note1-verify';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
for (const w of [390, 1440]) {
  const page = await browser.newPage({ viewport: { width: w, height: 844 }, deviceScaleFactor: w === 390 ? 2 : 1 });
  await page.goto('http://127.0.0.1:3229/films/the-truman-show?spoilers=none', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('a, button')].find(e => (e.innerText || '').includes('Открыть следующую часть'));
    const sum = document.querySelector('#film-evidence-appendix summary') ||
      [...document.querySelectorAll('summary')].find(e => (e.innerText || '').includes('Приложение'));
    if (!btn || !sum) return { err: true, btn: !!btn, sum: !!sum };
    const b = btn.getBoundingClientRect(), s = sum.getBoundingClientRect();
    return { gap: Math.round(s.top - b.bottom), btnH: Math.round(b.height), sumH: Math.round(s.height) };
  });
  console.log('W=' + w + ' ' + JSON.stringify(m));
  if (w === 390 && !m.err) {
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('a, button')].find(e => (e.innerText || '').includes('Открыть следующую часть'));
      window.scrollTo(0, window.scrollY + btn.getBoundingClientRect().top - 150);
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('a, button')].find(e => (e.innerText || '').includes('Открыть следующую часть'));
      window.scrollTo(0, window.scrollY + btn.getBoundingClientRect().top - 150);
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/note1-threshold-390.png` });
    console.log('SHOT threshold-390');
  }
  await page.close();
}
await browser.close();
