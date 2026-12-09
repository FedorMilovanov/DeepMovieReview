const { chromium } = require('/tmp/bm/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  for (const [name, port] of [['PR184', 3326], ['FIX', 3334]]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(500);
    const seq = [];
    let focusTrigger = false;
    for (let i = 0; i < 12 && !focusTrigger; i++) {
      await p.keyboard.press('Tab');
      const f = await p.evaluate(() => ({ cls: document.activeElement?.className || document.activeElement?.tagName }));
      seq.push(f.cls);
      if (String(f.cls).includes('readingOutlineTrigger')) focusTrigger = true;
    }
    const st = await p.evaluate(() => {
      const t = document.querySelector('.readingOutlineTrigger');
      const cs = getComputedStyle(t);
      return { outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, shadow: cs.boxShadow, expanded: t.getAttribute('aria-expanded') };
    });
    await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const opened = await p.evaluate(() => !document.querySelector('#reading-outline-panel').hidden);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    const closed = await p.evaluate(() => ({ hidden: document.querySelector('#reading-outline-panel').hidden, focusBack: String(document.activeElement?.className).includes('readingOutlineTrigger') }));
    console.log(name, JSON.stringify({ tabSeq: seq, focusStyle: st, openedByEnter: opened, afterEscape: closed }));
    await ctx.close();
  }
  await b.close();
})();
