import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const outDir = '/tmp/gm02-precise';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
for (const [tag, url] of [['defect', 'http://127.0.0.1:3228/'], ['fixed', 'http://127.0.0.1:3230/']]) {
  const page = await browser.newPage({ viewport: { width: 820, height: 900 }, deviceScaleFactor: 1.25 });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    if (a) a.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    const b = a.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  await page.screenshot({ path: `${outDir}/${tag}-rest-820-dpr125.png`, clip: { x: r.x, y: r.y + r.h - 12, width: r.w, height: 20 } });
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${outDir}/${tag}-hover-820-dpr125.png`, clip: { x: r.x, y: r.y + r.h - 12, width: r.w, height: 20 } });
  console.log('SHOT', tag);
  await page.close();
}
await browser.close();
