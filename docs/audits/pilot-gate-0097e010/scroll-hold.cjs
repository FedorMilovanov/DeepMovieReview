const { chromium } = require('/tmp/bm/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox','--disable-dev-shm-usage'] });
  for (const [file,label] of [['/tmp/p2/pilot.html','tip'],['/tmp/p2/vC-neutral.html','C']]) {
    const p = await (await b.newContext({ viewport:{width:390,height:844} })).newPage();
    await p.goto('file://'+file, { waitUntil:'load' });
    const order = await p.evaluate(() => {
      const art = document.querySelector('article');
      return [...art.children].map((el,i) => i + ':' + el.tagName.toLowerCase() + (el.id?('#'+el.id):'') + (el.className?('.'+el.className):''));
    });
    // scroll so the gate is in view, click it, watch whether the reader's place moves
    await p.evaluate(() => document.getElementById('gateLink').scrollIntoView({block:'center'}));
    await p.waitForTimeout(120);
    const before = await p.evaluate(() => ({ y: Math.round(scrollY), gateTop: Math.round(document.getElementById('gateLink').getBoundingClientRect().top) }));
    await p.click('#gateLink');
    await p.waitForTimeout(350);
    const after = await p.evaluate(() => ({ y: Math.round(scrollY), h1Top: Math.round(document.querySelector('#openSlot h1')?.getBoundingClientRect().top ?? -1), placeholderPresent: !!document.querySelector('article section.chap[hidden]') }));
    console.log(label, 'DOM order:', order.slice(-4).join(' | '));
    console.log(label, 'scroll before:', JSON.stringify(before), 'after:', JSON.stringify(after));
  }
  await b.close();
})();
