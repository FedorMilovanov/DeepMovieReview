import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w07-movie-mark';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 });
page.on('pageerror', e => errors.push(e.message));
await page.goto('file://' + dir + '/mark-live.html', { waitUntil: 'load' });
await page.waitForTimeout(300);
const readT = () => page.evaluate(() => {
  const out = [];
  document.querySelectorAll('#rowB .cell').forEach((c, i) => {
    const reels = [...c.querySelectorAll('.reel')].map(g => g.getAttribute('transform') || 'rest');
    out.push({ cell: i, reels });
  });
  return out;
});
console.log('BEFORE=' + JSON.stringify(await readT()));
// hover ячейки 48 px (индекс 3) в строке B
const a = page.locator('#rowB .cell').nth(3).locator('a');
const box = await a.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(800);
console.log('AFTER_0.8s=' + JSON.stringify(await readT()));
const clip = { x: Math.max(0, box.x - 150), y: Math.max(0, box.y - 70), width: 520, height: 230 };
await page.screenshot({ path: `${dir}/mark-hover-live.png`, clip });
// уводим мышь — затухание
await page.mouse.move(5, 5);
await page.waitForTimeout(700);
console.log('AFTER_LEAVE=' + JSON.stringify(await readT()));
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
