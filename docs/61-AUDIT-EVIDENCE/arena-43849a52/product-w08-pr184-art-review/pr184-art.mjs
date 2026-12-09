import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w08-pr184-art-review';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const url = 'http://127.0.0.1:3228/';
for (const [tag, w, dpr] of [['320', 320, 2], ['390', 390, 2], ['1440', 1440, 1]]) {
  const page = await browser.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: dpr });
  page.on('pageerror', e => errors.push(tag + ':' + e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dir}/pr184-header-${tag}.png`, clip: { x: 0, y: 0, width: w, height: 120 } });
  console.log('SHOT', tag);
  await page.close();
}
// реальный hover знака на 390 (DPR 2), 0.8 с
const page = await browser.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
page.on('pageerror', e => errors.push('hover:' + e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(500);
const logo = page.locator('a:has(.movieBrandMark), .movieBrandMark').first();
const box = await logo.boundingBox();
console.log('LOGO_BOX=' + JSON.stringify(box));
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(800);
await page.screenshot({ path: `${dir}/pr184-hover-390.png`, clip: { x: 0, y: 0, width: 390, height: 120 } });
const t = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('.movieBrandMark .reel, .movieBrandMark [transform]').forEach(g => out.push(g.getAttribute('transform')));
  return out.slice(0, 6);
});
console.log('TRANSFORMS=' + JSON.stringify(t));
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
