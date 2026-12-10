import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w14-gm02-final-acceptance';
mkdirSync(dir, { recursive: true });
const url = 'http://127.0.0.1:3232/';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });

const combos = [
  ['320', 320, 2], ['390', 390, 2],
  ['819', 819, 1.25], ['820-125', 820, 1.25], ['821', 821, 1.25],
  ['820-1', 820, 1], ['820-2', 820, 2], ['820-3', 820, 3],
  ['1024', 1024, 1], ['1440', 1440, 1],
];

async function shotPair(page, rect, tag, name) {
  // A: обычный кадр, B: карточка скрыта (вычитание), видео на паузе t=2
  await page.evaluate(() => {
    document.querySelectorAll('video').forEach(v => { try { v.currentTime = 2.0; v.pause(); } catch (e) {} });
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${dir}/A-${tag}-${name}.png`, clip: rect });
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    if (a) a.style.visibility = 'hidden';
  });
  await page.waitForTimeout(80);
  await page.screenshot({ path: `${dir}/B-${tag}-${name}.png`, clip: rect });
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    if (a) a.style.visibility = '';
  });
}

for (const [tag, w, dpr] of combos) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: dpr });
  page.on('pageerror', e => errors.push(tag + ':' + e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    if (a) a.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    const b = a.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  const clipEdge = { x: r.x, y: r.y + r.h - 14, width: r.w, height: 22 }; // запас под кромку

  // REST
  await shotPair(page, clipEdge, tag, 'rest');
  // HOVER
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
  await page.waitForTimeout(600);
  await shotPair(page, clipEdge, tag, 'hover');
  // FOCUS (программный; :focus-visible отмечу в отчёте)
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
    if (a) a.focus();
  });
  await page.waitForTimeout(300);
  await shotPair(page, clipEdge, tag, 'focus');
  // LEAVE (после hover, мышь уведена)
  await page.evaluate(() => { const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman')); if (a) a.blur(); });
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
  await page.waitForTimeout(500);
  await page.mouse.move(3, 3);
  await page.waitForTimeout(800);
  await shotPair(page, clipEdge, tag, 'leave');

  // отрицательный контроль: media выключена
  await page.evaluate(() => {
    document.querySelectorAll('video, img').forEach(el => { if (el.closest('a') && el.closest('a').getAttribute('href') && el.closest('a').getAttribute('href').includes('truman')) el.style.visibility = 'hidden'; });
  });
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
  await page.waitForTimeout(500);
  await shotPair(page, clipEdge, tag, 'nomedia');
  await page.evaluate(() => {
    document.querySelectorAll('video, img').forEach(el => el.style.visibility = '');
  });
  console.log('COMBO', tag);
  await page.close();
}

// переход poster→video на критической комбинации
const page = await browser.newPage({ viewport: { width: 820, height: 900 }, deviceScaleFactor: 1.25 });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(1400);
await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  if (a) a.scrollIntoView({ block: 'center' });
});
await page.waitForTimeout(500);
const r = await page.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find(a => (a.getAttribute('href') || '').includes('truman'));
  const b = a.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
});
await page.screenshot({ path: `${dir}/C-poster2video-card.png`, clip: { x: r.x, y: r.y, width: r.w, height: r.h } });
await page.close();
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
console.log('MATRIX_DONE');
