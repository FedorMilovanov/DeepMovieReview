const { chromium } = require('/tmp/bm/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  const out = [];
  for (const [label, port] of [['BEFORE', 3326], ['AFTER', 3327]]) {
    for (const fc of ['none', 'active']) {
      for (const rm of ['no-preference', 'reduce']) {
        const ctx = await b.newContext({ viewport: { width: 900, height: 500 }, forcedColors: fc, reducedMotion: rm });
        const p = await ctx.newPage();
        await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
        await p.waitForTimeout(500);
        const pre = await p.evaluate(() => { const m = document.querySelector('.movieBrandMark'); return { a: m.hasAttribute('data-active'), m: m.hasAttribute('data-motion-allowed') }; });
        const box = await (await p.$('a.brand')).boundingBox();
        await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await p.waitForTimeout(900);
        const post = await p.evaluate(() => {
          const m = document.querySelector('.movieBrandMark');
          return { a: m.hasAttribute('data-active'), reel: (m.querySelector('.movieReel').getAttribute('transform') || 'none'),
                   exposure: getComputedStyle(m.querySelector('.movieExposure')).opacity, anim: getComputedStyle(m.querySelector('.movieLetter')).animationName,
                   beam: getComputedStyle(m.querySelector('.movieBeam')).opacity };
        });
        out.push({ label, fc, rm, pre, post });
        await p.screenshot({ path: `/tmp/scroll/fc3-${label}-${fc}-${rm}.png`, clip: { x: 0, y: 0, width: 360, height: 80 } });
        await ctx.close();
      }
    }
  }
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
