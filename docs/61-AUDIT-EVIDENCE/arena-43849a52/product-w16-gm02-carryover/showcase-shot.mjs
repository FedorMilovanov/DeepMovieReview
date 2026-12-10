import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w16-gm02-carryover';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
for (const [w, dpr, tag] of [[390, 2, '390'], [1440, 1, '1440']]) {
  const page = await browser.newPage({ viewport: { width: w, height: 950 }, deviceScaleFactor: dpr });
  await page.goto('http://127.0.0.1:3232/', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const ff = document.querySelector('.featuredFilm') || document.querySelector('h2')?.closest('section');
    if (ff) ff.scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/showcase-${tag}.png` });
  // карточка целиком для обзора новых элементов
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/top-${tag}.png` });
  console.log('SHOT', tag);
  await page.close();
}
await browser.close();
