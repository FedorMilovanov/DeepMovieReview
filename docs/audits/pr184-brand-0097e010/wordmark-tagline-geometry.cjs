const { chromium } = require('/tmp/bm/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  for (const [name, port] of [['PR184', 3326], ['FIX', 3333]]) {
    for (const w of [320, 375, 390]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      const p = await ctx.newPage();
      await p.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: 'networkidle' });
      await p.waitForTimeout(700);
      const r = await p.evaluate(() => {
        const svg = document.querySelector('svg.movieWordmark');
        const box = svg.getBoundingClientRect();
        const vb = svg.viewBox.baseVal;
        const scale = box.width / vb.width;
        const tag = svg.querySelector('.movieTag').getBoundingClientRect();
        const letters = [...svg.querySelectorAll('.movieLetter')].map(l => l.getBoundingClientRect());
        const t = document.querySelector('.readingOutlineTrigger');
        const tr = t.getBoundingClientRect();
        return { svgW: Math.round(box.width), svgH: Math.round(box.height),
                 lettersW: Math.round(Math.max(...letters.map(q => q.right)) - Math.min(...letters.map(q => q.left))),
                 tagFontPx: +(parseFloat(getComputedStyle(svg.querySelector('.movieTag')).fontSize) * scale).toFixed(2),
                 triggerW: Math.round(tr.width), triggerH: Math.round(tr.height), vis: t.innerText.replace(/\s+/g, ' ').trim(),
                 dpr: devicePixelRatio };
      });
      console.log(name, w, JSON.stringify(r));
      await p.screenshot({ path: `/tmp/scroll/z-${name}-${w}.png`, clip: { x: 0, y: 0, width: w, height: 68 } });
      await ctx.close();
    }
  }
  await b.close();
})();
