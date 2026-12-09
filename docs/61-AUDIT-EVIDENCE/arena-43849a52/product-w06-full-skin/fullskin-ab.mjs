import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const outDir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w06-full-skin';
const SKIN = fs.readFileSync(outDir + '/full-skin.css', 'utf8');
const errors = [];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });

for (const [vname, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  page.on('pageerror', e => errors.push(vname + ':pageerror:' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(vname + ':console:' + m.text()); });
  await page.goto('http://localhost:3226/films/the-truman-show', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const before = await page.evaluate(() => {
    const de = document.querySelector('.diveEntry');
    const r = de ? de.getBoundingClientRect() : null;
    return {
      text: document.body.innerText,
      sliceEnd: r ? Math.round(r.bottom + window.scrollY + 120) : 6000,
      ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  await page.screenshot({ path: `${outDir}/before-${vname}.png`, clip: { x: 0, y: 0, width: vp.width, height: Math.min(before.sliceEnd, 30000) }, fullPage: true });
  await page.addStyleTag({ content: SKIN });
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => {
    const s = document.querySelector('.articleBody details summary');
    const r = s ? s.getBoundingClientRect() : null;
    return {
      text: document.body.innerText,
      ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      summaryH: r ? Math.round(r.height) : null
    };
  });
  await page.screenshot({ path: `${outDir}/after-${vname}.png`, clip: { x: 0, y: 0, width: vp.width, height: Math.min(before.sliceEnd, 30000) }, fullPage: true });
  console.log(vname, 'TEXT_IDENTICAL=' + (before.text === after.text), 'ovfBefore=' + before.ovf, 'ovfAfter=' + after.ovf, 'summaryH=' + after.summaryH, 'sliceEnd=' + before.sliceEnd);
  await page.close();
}
await browser.close();
console.log('JS_ERRORS=' + JSON.stringify(errors));
console.log('FULLSKIN_DONE');
