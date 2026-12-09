import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:3229/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(500);
const r = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('p').forEach((p, i) => {
    if (i > 12) return;
    const cs = getComputedStyle(p);
    out.push({ i, font: cs.fontFamily.slice(0, 32), size: cs.fontSize, cls: (p.className || '').slice(0, 30), txt: (p.innerText || '').slice(0, 28) });
  });
  return out;
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
