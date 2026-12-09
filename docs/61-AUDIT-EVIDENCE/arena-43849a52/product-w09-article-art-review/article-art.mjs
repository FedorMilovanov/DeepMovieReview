import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w09-article-art-review';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const url = 'http://127.0.0.1:3229/films/the-truman-show';

// ---- 390: сквозная съёмка ключевых секций ----
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
page.on('pageerror', e => errors.push('390:' + e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(800);

const probes = await page.evaluate(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { sel, font: cs.fontFamily.slice(0, 40), size: cs.fontSize, lh: cs.lineHeight, w: Math.round(r.width), text: (el.innerText || '').slice(0, 60) };
  };
  const out = { h1: pick('h1'), p: pick('article p, main p'), h2: pick('h2'), blocks: [] };
  document.querySelectorAll('main section, main > div').forEach((s) => {
    const h = s.querySelector('h2, h3');
    out.blocks.push((h ? h.innerText : s.className || s.tagName).slice(0, 50));
  });
  out.blocks = out.blocks.slice(0, 25);
  // измерительная строка: сколько знаков в средней строке абзаца
  const p = document.querySelector('article p, main p');
  if (p) {
    const range = document.createRange();
    const node = p.firstChild;
    if (node && node.nodeType === 3) {
      range.selectNodeContents(node);
      out.cplProbe = { chars: node.textContent.length, width: Math.round(p.getBoundingClientRect().width) };
    }
  }
  return out;
});
console.log('PROBES=' + JSON.stringify(probes));

const shots = [
  ['hero', 0],
  ['flow1', 1100],
  ['flow2', 2400],
];
for (const [name, y] of shots) {
  await page.evaluate((yy) => window.scrollTo(0, yy), y);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/art390-${name}.png` });
  console.log('SHOT 390-' + name);
}

// прокрутка по ключевым блокам
const anchors = [
  ['ledger', 'claimLedger, [class*="claimLedger"], [class*="ClaimLedger"]'],
  ['figure', 'figure'],
  ['diagram', '[class*="knowledgeDiagram"], [class*="KnowledgeDiagram"], svg[role="img"]'],
  ['duel', '[class*="articleDuel"], [class*="ArticleDuel"]'],
  ['gate', '[class*="spoilerGate"], [class*="SpoilerGate"], [class*="spoiler"] button, button[class*="spoiler"]'],
  ['details', 'details summary'],
  ['scenes', '#film-evidence-appendix, [class*="sceneTable"], table'],
];
for (const [name, sel] of anchors) {
  const found = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    el.scrollIntoView({ block: 'center' });
    return true;
  }, sel);
  if (found) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${dir}/art390-${name}.png` });
    console.log('SHOT 390-' + name);
  } else {
    console.log('MISS 390-' + name + ' (' + sel + ')');
  }
}
await page.close();

// ---- 1440: герой + середина потока + одна сложная секция ----
const dp = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
dp.on('pageerror', e => errors.push('1440:' + e.message));
await dp.goto(url, { waitUntil: 'load' });
await dp.waitForTimeout(800);
await dp.screenshot({ path: `${dir}/art1440-hero.png` });
console.log('SHOT 1440-hero');
await dp.evaluate(() => window.scrollTo(0, 2200));
await dp.waitForTimeout(400);
await dp.screenshot({ path: `${dir}/art1440-flow.png` });
console.log('SHOT 1440-flow');
const d1440 = await dp.evaluate(() => {
  const p = document.querySelector('article p, main p');
  const cs = p ? getComputedStyle(p) : null;
  return p ? { size: cs.fontSize, lh: cs.lineHeight, w: Math.round(p.getBoundingClientRect().width) } : null;
});
console.log('D1440=' + JSON.stringify(d1440));
await dp.close();
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
