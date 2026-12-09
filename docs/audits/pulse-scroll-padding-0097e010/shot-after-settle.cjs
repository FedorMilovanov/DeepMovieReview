const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const port = process.argv[2], id = process.argv[3], w = +process.argv[4], h = +process.argv[5], out = process.argv[6];
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  await p.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full#${id}`, { waitUntil: 'networkidle' });
  let last = null, stable = 0;
  for (let i = 0; i < 40 && stable < 3; i++) {
    await p.waitForTimeout(200);
    const v = await p.evaluate((a) => Math.round(document.getElementById(a).getBoundingClientRect().top), id);
    stable = v === last ? stable + 1 : 0; last = v;
  }
  const info = await p.evaluate((a) => {
    const el = document.getElementById(a); const hd = document.querySelector('.siteHeader').getBoundingClientRect();
    const r = document.createRange(); r.selectNodeContents(el);
    const line = r.getClientRects()[0];
    return { top: Math.round(el.getBoundingClientRect().top), lineTop: line ? Math.round(line.top) : null, hdBottom: Math.round(hd.bottom) };
  }, id);
  await p.screenshot({ path: out });
  console.log(out, JSON.stringify(info));
  await b.close();
})();
