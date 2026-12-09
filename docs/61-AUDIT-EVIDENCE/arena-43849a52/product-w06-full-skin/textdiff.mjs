import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const outDir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w06-full-skin';
const SKIN = fs.readFileSync(outDir + '/full-skin.css', 'utf8');
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:3226/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(700);
const t1 = await page.evaluate(() => document.body.innerText);
await page.addStyleTag({ content: SKIN });
await page.waitForTimeout(250);
const t2 = await page.evaluate(() => document.body.innerText);
const norm = s => s.replace(/[◆·]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
console.log('EQUAL_AFTER_NORMALIZE=' + (norm(t1) === norm(t2)));
const a = t1.split('\n'), b = t2.split('\n');
let diffs = 0;
const shown = [];
const max = Math.max(a.length, b.length);
for (let i = 0; i < max; i++) {
  if ((a[i] || '') !== (b[i] || '')) {
    diffs++;
    if (shown.length < 8) shown.push({ i, before: (a[i] || '(none)').slice(0, 55), after: (b[i] || '(none)').slice(0, 55) });
  }
}
console.log('DIFF_LINES=' + diffs, 'TOTAL_LINES=' + max);
for (const s of shown) console.log('D', JSON.stringify(s));
await browser.close();
console.log('TEXTDIFF_DONE');
