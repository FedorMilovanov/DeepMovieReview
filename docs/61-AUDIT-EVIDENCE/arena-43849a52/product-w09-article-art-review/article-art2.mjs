import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w09-article-art-review';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:3229/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(800);

// порог «Продолжить чтение?»
const gate = await page.evaluate(() => {
  const els = [...document.querySelectorAll('h2, h3, [class*="gate"], [class*="Gate"]')];
  const el = els.find(e => (e.innerText || '').includes('Продолжить чтение'));
  if (!el) return null;
  el.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -120);
  return true;
});
await page.waitForTimeout(600);
if (gate) { await page.screenshot({ path: `${dir}/art390-gate.png` }); console.log('SHOT gate'); }

// приложение (таблица сцен)
const app = await page.evaluate(() => {
  const el = document.querySelector('#film-evidence-appendix');
  if (!el) return null;
  el.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -120);
  return { open: el.open, text: (el.innerText || '').slice(0, 80) };
});
await page.waitForTimeout(600);
console.log('APPENDIX=' + JSON.stringify(app));
await page.screenshot({ path: `${dir}/art390-appendix.png` });
console.log('SHOT appendix');

// ритм: зазоры между крупными блоками
const gaps = await page.evaluate(() => {
  const blocks = [...document.querySelectorAll('article > *, main > *')].filter(el => el.getBoundingClientRect().height > 40);
  const out = [];
  for (let i = 1; i < Math.min(blocks.length, 30); i++) {
    const a = blocks[i - 1].getBoundingClientRect(), b = blocks[i].getBoundingClientRect();
    const gap = Math.round(b.top + window.scrollY - (a.bottom + window.scrollY));
    out.push({ from: (blocks[i-1].className || blocks[i-1].tagName).slice(0, 24), to: (blocks[i].className || blocks[i].tagName).slice(0, 24), gap });
  }
  return out;
});
console.log('GAPS=' + JSON.stringify(gaps));
await browser.close();
