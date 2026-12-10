import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const outBase = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w18-reader-art-acceptance';
mkdirSync(outBase, { recursive: true });
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const configs = [
  ['main-390', 'http://127.0.0.1:3233/', 390, 2],
  ['main-1440', 'http://127.0.0.1:3233/', 1440, 1],
  ['cand-390', 'http://127.0.0.1:3232/', 390, 2],
  ['cand-1440', 'http://127.0.0.1:3232/', 1440, 1],
];
const log = {};
for (const [tag, base, w, dpr] of configs) {
  const dir = `${outBase}/${tag}`;
  mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: w, height: 844 }, deviceScaleFactor: dpr });
  const actions = [];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  // 1) главная
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${dir}/01-home.png` });

  // 2) клик «ОТКРЫТЬ РАЗБОР» (действие 1)
  const cta = page.locator('a[href*="truman"]').first();
  await cta.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await cta.click();
  actions.push('click CTA');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${dir}/02-article-top.png` });

  // 3) оглавление (действие 2) — если есть кнопка «Разделы»
  const outlineBtn = page.getByRole('button', { name: /раздел/i }).first();
  let outlineWorks = false;
  if (await outlineBtn.count()) {
    await outlineBtn.click();
    actions.push('open outline');
    await page.waitForTimeout(500);
    outlineWorks = true;
    await page.screenshot({ path: `${dir}/03-outline.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }

  // 4) якоря статьи: глава 1, середина, вердикт — фикс-скроллы
  const anchors = await page.evaluate(() => {
    const hs = [...document.querySelectorAll('h2')];
    return hs.map(h => h.textContent.trim().slice(0, 40));
  });
  const targets = [0, Math.floor(anchors.length / 2), anchors.length - 1];
  let i = 4;
  for (const t of targets) {
    await page.evaluate((idx) => {
      const hs = [...document.querySelectorAll('h2')];
      if (hs[idx]) hs[idx].scrollIntoView({ block: 'start' });
    }, t);
    actions.push('scroll to h2 #' + (t + 1));
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/0${i}-h2-${t + 1}.png` });
    i++;
  }

  // 5) конец статьи (возвраты)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  actions.push('scroll to end');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/07-end.png` });

  // 6) назад (действие) — continuity
  await page.goBack();
  actions.push('back');
  await page.waitForTimeout(1200);
  const afterBack = await page.evaluate(() => ({
    url: location.pathname,
    scrollY: window.scrollY,
  }));
  await page.screenshot({ path: `${dir}/08-back.png` });

  log[tag] = {
    actions, errors, outlineWorks,
    h2Count: anchors.length,
    h2Titles: anchors,
    afterBack,
  };
  console.log('JOURNEY', tag, JSON.stringify({ actions: actions.length, outlineWorks, h2: anchors.length, afterBack }));
  await page.close();
}
writeFileSync(`${outBase}/journey-log.json`, JSON.stringify(log, null, 2));
await browser.close();
console.log('JOURNEY_DONE');
