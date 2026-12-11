import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w20-cta-rhythm';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:3232/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(1300);
// найти виджет «Качество»
const info = await page.evaluate(() => {
  const els = [...document.querySelectorAll('*')].filter(e => e.children.length <= 3 && /Качество/i.test(e.textContent) && e.textContent.length < 60);
  return els.map(e => ({
    tag: e.tagName, cls: e.className,
    text: e.textContent.trim().slice(0, 50),
    rect: (() => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })(),
  }));
});
console.log('WIDGETS=' + JSON.stringify(info));
// скрин зоны виджета (внизу страницы)
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(600);
await page.screenshot({ path: `${dir}/quality-widget-390.png` });
// клик по «Авто» — что за опции?
const toggle = page.getByText('Авто', { exact: false }).first();
if (await toggle.count()) {
  await toggle.click();
  await page.waitForTimeout(500);
  const opts = await page.evaluate(() => {
    const menu = [...document.querySelectorAll('*')].filter(e => e.children.length && e.textContent.length < 200 && /720|1080|4K|качеств/i.test(e.textContent));
    return [...new Set(menu.map(e => e.textContent.trim().slice(0, 80)))].slice(0, 6);
  });
  console.log('AFTER_CLICK=' + JSON.stringify(opts));
  await page.screenshot({ path: `${dir}/quality-open-390.png` });
}
await browser.close();
console.log('DONE');
