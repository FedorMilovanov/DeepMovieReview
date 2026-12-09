import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const dir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w04-gate-check';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });

async function leakProbe(file) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('file://' + dir + '/' + file, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const textHits = (document.body.innerText.match(/дожд/gi) || []).length;
    let attrHits = 0;
    for (const el of document.querySelectorAll('[alt],[aria-label],[title]')) {
      for (const a of ['alt', 'aria-label', 'title']) {
        const v = el.getAttribute(a) || '';
        attrHits += (v.match(/дожд/gi) || []).length;
      }
    }
    const btn = document.getElementById('gateLink');
    return { textHits, attrHits, btnText: btn ? btn.textContent.trim() : 'no-btn' };
  });
  await page.close();
  return r;
}

async function behaviorProbe(file, withHash) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('file://' + dir + '/' + file + (withHash ? '#open' : ''), { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const pre = await page.evaluate(() => {
    const slot = document.getElementById('openSlot');
    return { slotHidden: slot.hidden, slotLen: slot.innerHTML.length, gateDisplay: getComputedStyle(document.querySelector('.gate')).display };
  });
  let post = null;
  if (!withHash) {
    await page.click('#gateLink');
    await page.waitForTimeout(500);
    post = await page.evaluate(() => {
      const slot = document.getElementById('openSlot');
      const h1 = slot.querySelector('h1');
      return { slotHidden: slot.hidden, h1: h1 ? h1.textContent.trim() : 'no-h1', focus: document.activeElement ? document.activeElement.tagName + ':' + (document.activeElement.textContent || '').trim().slice(0, 30) : 'none', gateDisplay: getComputedStyle(document.querySelector('.gate')).display };
    });
  } else {
    post = await page.evaluate(() => {
      const slot = document.getElementById('openSlot');
      const h1 = slot.querySelector('h1');
      return { slotHidden: slot.hidden, h1: h1 ? h1.textContent.trim() : 'no-h1', gateDisplay: getComputedStyle(document.querySelector('.gate')).display };
    });
  }
  await page.close();
  return { pre, post };
}

for (const f of ['pilot-ea84051-orig.html', 'pilot-nexus-patched.html', 'pilot-variantC-neutral.html']) {
  console.log('== ' + f);
  console.log('  LEAK', JSON.stringify(await leakProbe(f)));
  console.log('  CLICK', JSON.stringify(await behaviorProbe(f, false)));
  console.log('  HASHRELOAD', JSON.stringify(await behaviorProbe(f, true)));
}
await browser.close();
console.log('GATE_VERIFY_DONE');
