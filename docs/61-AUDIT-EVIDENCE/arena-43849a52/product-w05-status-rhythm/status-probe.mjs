import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const outDir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w05-status-rhythm';
const base = 'http://localhost:3225';
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });

async function measure(page) {
  return page.evaluate(() => {
    const rows = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length <= 2 && /^Проверки дают/.test((el.textContent || '').trim())) {
        const r = el.getBoundingClientRect();
        const prev = el.closest('section,article,div')?.previousElementSibling;
        rows.push({ tag: el.tagName, cls: el.className, h: Math.round(r.height), text: (el.textContent || '').trim().slice(0, 60), html: el.outerHTML.slice(0, 160) });
        if (rows.length >= 12) break;
      }
    }
    const details = [];
    for (const d of document.querySelectorAll('details')) {
      const r = d.getBoundingClientRect();
      const s = d.querySelector('summary');
      details.push({ h: Math.round(r.height), sum: s ? s.textContent.trim().slice(0, 50) : '' });
    }
    const h1 = document.querySelector('h1');
    return { h1: h1 ? h1.textContent.trim() : 'none', rows, detailsCount: details.length, details: details.slice(0, 12) };
  });
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => errors.push('pageerror:' + e.message));
await page.goto(base + '/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(900);
const m = await measure(page);
console.log('H1', JSON.stringify(m.h1));
console.log('ROWS', m.rows.length);
for (const r of m.rows) console.log('  ROW', JSON.stringify(r));
console.log('DETAILS', m.detailsCount);
for (const d of m.details) console.log('  D', JSON.stringify(d));
// chapter-1 clip screenshot (from h1 to ~3000px below)
const h1box = await page.evaluate(() => { const h = document.querySelector('h1'); const r = h.getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top + window.scrollY - 40), w: document.documentElement.clientWidth }; });
await page.screenshot({ path: outDir + '/before-desktop-ch1.png', clip: { x: 0, y: h1box.y, width: 1440, height: 3000 }, fullPage: true });
console.log('SHOT_BEFORE_DESKTOP');
console.log('JS_ERRORS=' + JSON.stringify(errors));
await browser.close();
console.log('PROBE1_DONE');
