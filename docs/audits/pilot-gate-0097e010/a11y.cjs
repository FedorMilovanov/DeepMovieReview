const { chromium } = require('/tmp/bm/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox','--disable-dev-shm-usage'] });
  for (const [file,label] of [['/tmp/pilot/pilot.html','orig'],['/tmp/pilot/pilot-fixed.html','fixed']]) {
    const p = await (await b.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true })).newPage();
    await p.goto('file://'+file, { waitUntil:'load' });
    const closed = await p.evaluate(() => ({
      focusables: document.querySelectorAll('a[href],button,[tabindex]:not([tabindex="-1"])').length,
      h1s: document.querySelectorAll('h1').length,
      headings: [...document.querySelectorAll('h1,h2')].map(h=>h.tagName+':'+h.textContent.trim().slice(0,28)),
    }));
    await p.click('#gateLink'); await p.waitForTimeout(400);
    const opened = await p.evaluate(() => ({
      h1s: document.querySelectorAll('h1').length,
      headings: [...document.querySelectorAll('h1,h2,h3')].filter(h=>h.offsetParent).map(h=>h.tagName+':'+h.textContent.trim().slice(0,30)),
      firstSentenceY: Math.round(document.querySelector('#openSlot p')?.getBoundingClientRect().top ?? -1),
      slotTop: Math.round(document.getElementById('openSlot').getBoundingClientRect().top),
      scrollY: Math.round(scrollY),
      // does the chapter land under the reader's eye, or somewhere else on the page?
      viewportH: window.innerHeight,
    }));
    console.log(label, JSON.stringify({closed, opened}, null, 1));
  }
  await b.close();
})();
