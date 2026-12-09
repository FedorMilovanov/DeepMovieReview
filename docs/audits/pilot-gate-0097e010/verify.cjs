const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const path = process.argv[2] || '/tmp/pilot/pilot.html';
const tag = process.argv[3] || 'orig';
const out = {};
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path, { waitUntil: 'load' });
  await p.waitForTimeout(300);

  const closed = await p.evaluate(() => {
    const slot = document.getElementById('openSlot');
    const btn = document.getElementById('gateLink');
    const gateSec = btn?.closest('section.chap');
    return {
      slotHidden: slot?.hidden,
      slotEmpty: !(slot?.innerHTML || '').trim(),
      buttonText: (btn?.textContent || '').trim(),
      // heading visible directly above the gate = what the reader is promised
      sectionH1: (gateSec?.querySelector('h1')?.textContent || '').trim(),
      sectionEyebrow: (gateSec?.querySelector('.eyebrow')?.textContent || '').trim(),
      h1Total: document.querySelectorAll('article h1, main h1').length,
      gateVisible: btn ? getComputedStyle(btn.closest('.gate')).display !== 'none' : null,
    };
  });

  await p.click('#gateLink');
  await p.waitForTimeout(400);
  const opened = await p.evaluate(() => {
    const slot = document.getElementById('openSlot');
    const h1s = [...slot.querySelectorAll('h1')].map(h => h.textContent.trim());
    const secs = [...slot.querySelectorAll('section.chap')].map(s => ({
      eyebrow: (s.querySelector('.eyebrow')?.textContent || '').trim(),
      h1: (s.querySelector('h1')?.textContent || '').trim(),
    }));
    const gateSec = document.querySelector('article .chap .gate')?.closest('section.chap');
    return {
      slotHidden: slot.hidden,
      slotH1: h1s,
      slotSections: secs,
      // is the placeholder ("Глава, которая меняет правила") still on the page?
      placeholderStillVisible: gateSec ? gateSec.offsetParent !== null && (gateSec.textContent || '').includes('Глава, которая меняет правила') : null,
      placeholderDisplay: gateSec ? getComputedStyle(gateSec).display : null,
      hash: location.hash,
      // every eyebrow in the visible article, to spot the doubled "03 / Порог"
      eyebrows: [...document.querySelectorAll('article .chap')].map(s => (s.querySelector('.eyebrow')?.textContent || '').trim()),
    };
  });
  await p.screenshot({ path: `/tmp/pilot/${tag}-after-gate-390.png`, fullPage: false });

  // reload with #open: does the promise "everything stays" hold?
  // A fresh document load, not a same-document hash change: the page is already
  // at ...#open after the click, so navigating to the same URL would not reload.
  await p.goto('about:blank');
  await p.goto('file://' + path + '#open', { waitUntil: 'load' });
  await p.waitForTimeout(600);
  const reloaded = await p.evaluate(() => {
    const slot = document.getElementById('openSlot');
    return { slotHidden: slot?.hidden, hasH1: !!slot?.querySelector('h1'),
      h1: slot?.querySelector('h1')?.textContent?.trim() || null };
  });

  out[tag] = { closed, opened, reloaded, pageErrors: errs };
  console.log(JSON.stringify(out, null, 2));
  await b.close();
})();
