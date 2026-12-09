const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const port = +process.argv[2], label = process.argv[3], w = +process.argv[4], h = +process.argv[5];
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const seed = await ctx.newPage();
  await seed.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full`, { waitUntil: 'networkidle' });
  await seed.waitForTimeout(700);
  const ids = await seed.evaluate(() => [...document.querySelectorAll('[id]')]
    .filter(e => e.closest('.articleShell') && e.getBoundingClientRect().height > 0 && !['title','desc'].includes(e.tagName.toLowerCase()))
    .map(e => e.id));
  await seed.close();
  const p = await ctx.newPage();
  const rows = [];
  for (const id of ids) {
    await p.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full#${encodeURIComponent(id)}`, { waitUntil: 'load' });
    let last = null, stable = 0;
    for (let i = 0; i < 25 && stable < 3; i++) {
      await p.waitForTimeout(100);
      const t = await p.evaluate((a) => { const e = document.getElementById(a); return e ? Math.round(e.getBoundingClientRect().top) : null; }, id);
      stable = t === last ? stable + 1 : 0; last = t;
    }
    const r = await p.evaluate((a) => {
      const el = document.getElementById(a);
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const hd = document.querySelector('.siteHeader').getBoundingClientRect();
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let glyphTop = Infinity;
      while (walker.nextNode()) { const t = walker.currentNode; if (!t.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(t);
        for (const q of rg.getClientRects()) if (q.height > 0 && q.top < glyphTop) glyphTop = q.top; }
      return { tag: el.tagName, box: Math.round(rect.top), hd: Math.round(hd.bottom),
               glyph: Number.isFinite(glyphTop) ? Math.round(glyphTop) : null,
               boxClr: Math.round(rect.top - hd.bottom), glyphClr: Number.isFinite(glyphTop) ? Math.round(glyphTop - hd.bottom) : null };
    }, id);
    rows.push({ id, ...r });
  }
  const text = rows.filter(r => r && r.glyphClr != null);
  const bad = text.filter(r => r.glyphClr < 0);
  const thin = text.filter(r => r.glyphClr >= 0 && r.glyphClr < 12);
  console.log(label, JSON.stringify({ total: rows.length, measured: text.length, overlapping: bad.length, thin: thin.length,
    worst: bad.sort((a,b)=>a.glyphClr-b.glyphClr).slice(0,12), thinSample: thin.slice(0,8), badIds: bad.map(r=>r.id) }));
  await b.close();
})();
