const { chromium } = require('/tmp/bm/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  for (const w of [320, 375, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto('http://127.0.0.1:3334/films/the-truman-show', { waitUntil: 'networkidle' });
    await p.waitForTimeout(500);
    console.log(w, JSON.stringify(await p.evaluate(() => {
      const t = document.querySelector('.readingOutlineTrigger'), pos = t.querySelector('.readingOutlinePosition').getBoundingClientRect();
      const m = document.querySelector('.menuButton').getBoundingClientRect(); const tr = t.getBoundingClientRect();
      const glyph = t.querySelector('.readingOutlineGlyph');
      return { trig: [Math.round(tr.left), Math.round(tr.right)], pos: [Math.round(pos.left), Math.round(pos.right)],
               menuLeft: Math.round(m.left), gap: Math.round(m.left - tr.right),
               glyphShown: getComputedStyle(glyph).display !== 'none',
               centerX: Math.round((pos.left + pos.right) / 2 - tr.left), halfW: Math.round(tr.width / 2),
               fullLabel: t.getAttribute('aria-label') };
    })));
    await p.screenshot({ path: `/tmp/scroll/glyph-${w}.png`, clip: { x: 0, y: 0, width: w, height: 68 } });
    await ctx.close();
  }
  await b.close();
})();
