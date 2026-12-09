const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const path = process.argv[2], tag = process.argv[3] || 'x';
const NEEDLES = ['дожд', 'Дожд', 'Кадр', 'Kaiser', 'Кайзер', 'пар', 'банк'];
(async () => {
  const b = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox','--disable-dev-shm-usage'] });
  const out = {};
  for (const [w,h,mob] of [[390,844,true],[1440,900,false],[320,568,true]]) {
    const ctx = await b.newContext({ viewport:{width:w,height:h}, isMobile:mob, hasTouch:mob, deviceScaleFactor:1 });
    const p = await ctx.newPage();
    await p.goto('file://' + path, { waitUntil:'load' });
    await p.waitForTimeout(250);
    out[w] = await p.evaluate((needles) => {
      const vis = (root) => (root.innerText || '').toLowerCase();
      const attrs = (root) => [...root.querySelectorAll('*')].flatMap(e => ['alt','aria-label','title','aria-description'].map(a => e.getAttribute(a) || '')).join(' ').toLowerCase();
      const body = document.body;
      const res = { visible: {}, attrs: {} };
      for (const n of needles) {
        const k = n.toLowerCase();
        res.visible[n] = (vis(body).split(k).length - 1);
        res.attrs[n] = (attrs(body).split(k).length - 1);
      }
      res.button = document.getElementById('gateLink')?.textContent.trim();
      res.slotHidden = document.getElementById('openSlot')?.hidden;
      res.buttonVisible = !!document.getElementById('gateLink')?.offsetParent;
      return res;
    }, NEEDLES);
    await ctx.close();
  }
  console.log(tag, JSON.stringify(out, null, 1));
  await b.close();
})();
