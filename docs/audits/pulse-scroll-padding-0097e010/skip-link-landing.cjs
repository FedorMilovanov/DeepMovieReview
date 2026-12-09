const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const port = +process.argv[2], label = process.argv[3];
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  const out = [];
  for (const [w,h] of [[390,844],[1440,900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    // direct load #main
    const p = await ctx.newPage();
    await p.goto(`http://127.0.0.1:${port}/films/the-truman-show#main`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1200);
    const load = await p.evaluate(() => {
      const m = document.getElementById('main'); const hd = document.querySelector('.siteHeader').getBoundingClientRect();
      return { y: Math.round(scrollY), mainTop: Math.round(m.getBoundingClientRect().top), hdBottom: Math.round(hd.bottom) };
    });
    // keyboard: Tab -> Enter on skip link
    const q = await ctx.newPage();
    await q.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: 'networkidle' });
    await q.evaluate(() => window.scrollTo(0, 1500)); await q.waitForTimeout(400);
    await q.keyboard.press('Tab'); await q.waitForTimeout(200);
    const focused = await q.evaluate(() => { const a = document.activeElement; return a ? (a.className || a.tagName) + '|' + (a.textContent||'').trim().slice(0,24) : null; });
    await q.keyboard.press('Enter'); await q.waitForTimeout(900);
    const entered = await q.evaluate(() => {
      const m = document.getElementById('main'); const hd = document.querySelector('.siteHeader').getBoundingClientRect();
      return { y: Math.round(scrollY), mainTop: Math.round(m.getBoundingClientRect().top), hdBottom: Math.round(hd.bottom) };
    });
    out.push({ vp: w, focused, load, entered });
    await ctx.close();
  }
  console.log(label, JSON.stringify(out));
  await b.close();
})();
