import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const base = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w17-interaction-lab/prototypes';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const files = ['01-map-relations.html', '02-score-dramaturgy.html', '03-six-lenses.html'];
for (const f of files) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.goto('file://' + base + '/' + f, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${base}/../shot-${f.slice(0,2)}-390.png` });
  // SVG-вид
  await page.click('.seg button:nth-child(2)');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${base}/../shot-${f.slice(0,2)}-390-svg.png` });
  console.log('SHOT', f);
  await page.close();
}
await browser.close();
