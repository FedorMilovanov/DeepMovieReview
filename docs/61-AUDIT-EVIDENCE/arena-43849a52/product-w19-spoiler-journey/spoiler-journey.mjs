import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const outBase = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w19-spoiler-journey';
mkdirSync(outBase, { recursive: true });
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const log = {};
for (const [tag, w, dpr] of [['320', 320, 2], ['390', 390, 2], ['1440', 1440, 1]]) {
  const dir = `${outBase}/${tag}`;
  mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: w, height: 844 }, deviceScaleFactor: dpr });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const steps = [];

  // статья часть 1 (по умолчанию)
  await page.goto('http://127.0.0.1:3232/films/the-truman-show', { waitUntil: 'load' });
  await page.waitForTimeout(1300);
  const t1 = await page.evaluate(() => ({
    spoilers: document.body.innerText.includes('ПОЛНЫЕ СПОЙЛЕРЫ') ? 'full-badge?' : 'default',
    gated: document.querySelectorAll('[data-spoiler], .spoilerBlock, .spoilerGated').length,
  }));
  await page.screenshot({ path: `${dir}/01-part1-top.png` });

  // конец части 1 → CTA дальше
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/02-part1-end.png` });
  const next = page.locator('a[href*="следующ"], a[href*="minor"], a[href*="part"]').first();
  const href1 = await next.getAttribute('href').catch(() => null);
  if (href1) { await next.click(); steps.push('cta2:' + href1); } else {
    // ищем по тексту
    const alt = page.getByRole('link', { name: /следующ/i }).first();
    if (await alt.count()) { await alt.click(); steps.push('cta2:byText'); }
  }
  await page.waitForTimeout(1300);

  // часть 2 (minor)
  const t2 = await page.evaluate(() => ({
    url: location.pathname + location.search,
    fullSpoilerText: document.body.innerText.includes('ПОЛНЫЕ СПОЙЛЕРЫ'),
    caustics: document.body.innerText.toLowerCase().includes('caustics'),
  }));
  await page.screenshot({ path: `${dir}/03-part2-top.png` });

  // переключение на полные спойлеры: ищем контроль
  const spoilerToggle = page.getByRole('link', { name: /спойлер/i }).first();
  let t3 = null;
  if (await spoilerToggle.count()) {
    const href2 = await spoilerToggle.getAttribute('href');
    steps.push('spoilerToggle:' + href2);
    await spoilerToggle.click();
    await page.waitForTimeout(1300);
    t3 = await page.evaluate(() => ({
      url: location.pathname + location.search,
      fullSpoilerText: document.body.innerText.includes('ПОЛНЫЕ СПОЙЛЕРЫ'),
    }));
    await page.screenshot({ path: `${dir}/04-full-top.png` });
  } else {
    // прямой переход full
    await page.goto('http://127.0.0.1:3232/films/the-truman-show?spoilers=full', { waitUntil: 'load' });
    await page.waitForTimeout(1300);
    steps.push('direct:full');
    t3 = await page.evaluate(() => ({
      url: location.pathname + location.search,
      fullSpoilerText: document.body.innerText.includes('ПОЛНЫЕ СПОЙЛЕРЫ'),
    }));
    await page.screenshot({ path: `${dir}/04-full-top.png` });
  }

  // конец части 2/full
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/05-end.png` });

  log[tag] = { steps, t1, t2, t3, errors };
  console.log('JOURNEY', tag, JSON.stringify({ steps, t2, t3, err: errors.length }));
  await page.close();
}
writeFileSync(`${outBase}/spoiler-journey-log.json`, JSON.stringify(log, null, 2));
await browser.close();
console.log('DONE');
