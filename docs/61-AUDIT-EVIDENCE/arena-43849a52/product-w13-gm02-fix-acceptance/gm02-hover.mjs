import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = process.argv[2] || '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w13-gm02-fix-acceptance';
const url = process.argv[3] || 'http://127.0.0.1:3228/';
const tag = process.argv[4] || 'defect';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
for (const [w, dpr] of [[820, 1.25], [1440, 1], [390, 2]]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: dpr });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    if (a) a.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    const b = a.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  // HOVER — активируем scale3d(1.02) постера
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
  await page.waitForTimeout(600); // дать трансформу примениться
  await page.screenshot({ path: `${dir}/${tag}-hover-${w}-dpr${dpr}.png`, clip: { x: r.x, y: r.y + r.h - 40, width: r.w, height: 40 } });
  console.log(`SHOT ${tag} ${w}@dpr${dpr} rect=${Math.round(r.w)}x${Math.round(r.h)}`);
  await page.close();
}
await browser.close();
