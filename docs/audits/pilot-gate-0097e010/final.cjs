const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const path = process.argv[2], tag = process.argv[3];
(async () => {
  const b = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox','--disable-dev-shm-usage'] });
  const res = {};
  for (const [w,h,mob] of [[390,844,true],[1440,900,false]]) {
    const ctx = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:2, isMobile:mob, hasTouch:mob });
    const p = await ctx.newPage();
    const errs=[]; p.on('pageerror', e=>errs.push(e.message));
    await p.goto('file://'+path, { waitUntil:'load' });
    await p.waitForTimeout(200);
    const closed = await p.evaluate(() => ({
      visibleChapters: [...document.querySelectorAll('article section.chap')].filter(s=>s.offsetParent)
        .map(s=>({eyebrow:(s.querySelector('.eyebrow')?.textContent||'').trim(), h1:(s.querySelector('h1')?.textContent||'').trim()})),
      button: document.getElementById('gateLink').textContent.trim(),
      slotHidden: document.getElementById('openSlot').hidden,
    }));
    await p.click('#gateLink');
    await p.waitForTimeout(450);
    const opened = await p.evaluate(() => ({
      visibleChapters: [...document.querySelectorAll('article section.chap')].filter(s=>s.offsetParent)
        .map(s=>({eyebrow:(s.querySelector('.eyebrow')?.textContent||'').trim(), h1:(s.querySelector('h1')?.textContent||'').trim()})),
      hiddenChapters: [...document.querySelectorAll('article section.chap')].filter(s=>!s.offsetParent).length,
      focus: document.activeElement?.tagName + ': ' + (document.activeElement?.textContent||'').trim().slice(0,40),
      hash: location.hash,
      // a reader who scrolls up must not meet a promise for what they already read
      promiseLeft: [...document.querySelectorAll('article .chap')].filter(s=>s.offsetParent).some(s=>(s.textContent||'').includes('не стоит знать заранее')),
    }));
    await p.screenshot({ path:`/tmp/pilot/${tag}-${w}-open.png` });
    // scroll to top for a "before/after" pair that shows what the reader sees after opening
    await p.evaluate(() => window.scrollTo(0,0));
    await p.waitForTimeout(150);
    await p.screenshot({ path:`/tmp/pilot/${tag}-${w}-top.png` });
    // clicking the (already opened) gate again must not navigate away
    await p.goto('about:blank'); await p.goto('file://'+path+'#open', { waitUntil:'load' });
    await p.waitForTimeout(400);
    const reload = await p.evaluate(() => ({
      slotHidden: document.getElementById('openSlot').hidden,
      chapter: document.querySelector('#openSlot h1')?.textContent.trim() || null,
      visibleChapters: [...document.querySelectorAll('article section.chap')].filter(s=>s.offsetParent).length,
      promiseLeft: [...document.querySelectorAll('article .chap')].filter(s=>s.offsetParent).some(s=>(s.textContent||'').includes('не стоит знать заранее')),
      gateHidden: !document.querySelector('.gate')?.offsetParent,
    }));
    res[w] = { closed, opened, reload, errs };
    await ctx.close();
  }
  console.log(JSON.stringify(res, null, 1));
  await b.close();
})();
