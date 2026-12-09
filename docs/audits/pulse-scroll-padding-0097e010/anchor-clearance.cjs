const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const port = +process.argv[2], label = process.argv[3];
const targets = ['truman-article-method', 'film-evidence-appendix', 'film-scene-table-title', 'evidence-map-title'];
const vps = [[320,720],[390,844],[1024,400],[1280,420],[1440,900]];
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  const rows = [];
  for (const [w, h] of vps) {
    for (const id of targets) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full#${id}`, { waitUntil: 'networkidle' });
      let last = null, stable = 0, top = null;
      for (let i = 0; i < 40 && stable < 4; i++) {
        await p.waitForTimeout(120);
        top = await p.evaluate((a) => Math.round(document.getElementById(a).getBoundingClientRect().top), id);
        stable = top === last ? stable + 1 : 0; last = top;
      }
      const r = await p.evaluate((a) => {
        const el = document.getElementById(a);
        const rect = el.getBoundingClientRect();
        const hd = document.querySelector('.siteHeader').getBoundingClientRect();
        // first line box of the element's own text, taken from a text node walk
        const rg = document.createRange(); rg.selectNodeContents(el);
        const lineTops = [...rg.getClientRects()].map(q => Math.round(q.top)).filter(t => Number.isFinite(t));
        const firstLine = lineTops.length ? Math.min(...lineTops) : null;
        const y = Math.round(rect.top + 6);
        const owners = [0.25, 0.5, 0.75].map(f => {
          const e = document.elementFromPoint(Math.round(rect.left + rect.width * f), y);
          return e ? (e.closest('.siteHeader') ? 'header' : 'content') : 'none';
        });
        return { elTop: Math.round(rect.top), hdBottom: Math.round(hd.bottom), firstLine,
                 clearance: Math.round(rect.top - hd.bottom), coveredTopBand: owners.includes('header'), y: Math.round(scrollY) };
      }, id);
      rows.push({ vp: `${w}x${h}`, id: id.replace('truman-', ''), ...r, stable, errors: errs.length });
      await ctx.close();
    }
  }
  console.log(label, JSON.stringify(rows));
  await b.close();
})();
