import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:3229/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(1200);
const r = await page.evaluate(() => {
  const k = [...document.querySelectorAll('button, [role="button"], label, div')].find(e => e.children.length < 4 && (e.innerText || '').trim().startsWith('Качество'));
  const f = document.querySelector('footer');
  if (!k) return { found: false };
  const kb = k.getBoundingClientRect(), fb = f ? f.getBoundingClientRect() : null;
  return { found: true, cls: (k.className || '').slice(0, 40), afterFooter: fb ? (kb.top > fb.bottom) : null };
});
console.log('QUALITY=' + JSON.stringify(r));
await browser.close();
