const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const ports = { main: 3320, pr184: 3326, fix: 3334 };
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  const rows = [];
  for (const w of [320, 330, 345, 360, 375, 390, 414, 430, 480]) {
    const row = { w };
    for (const [name, port] of Object.entries(ports)) {
      const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      const p = await ctx.newPage();
      await p.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: 'networkidle' });
      await p.waitForTimeout(450);
      row[name] = await p.evaluate(() => {
        const t = document.querySelector('.readingOutlineTrigger'); const m = document.querySelector('.menuButton');
        const tr = t.getBoundingClientRect(), mr = m.getBoundingClientRect();
        const pos = t.querySelector('.readingOutlinePosition').getBoundingClientRect();
        const ov = (a, c) => Math.max(0, Math.round(Math.min(a.right, c.right) - Math.max(a.left, c.left)));
        return { trigOverlap: ov(tr, mr), counterOverlap: ov(pos, mr), gap: Math.round(mr.left - tr.right), hScroll: document.documentElement.scrollWidth - innerWidth };
      });
      if (name === 'fix' && [320, 375].includes(w)) await p.screenshot({ path: `/tmp/scroll/final-${w}.png`, clip: { x: 0, y: 0, width: w, height: 66 } });
      await ctx.close();
    }
    rows.push(row);
  }
  console.log(JSON.stringify(rows));
  await b.close();
})();
