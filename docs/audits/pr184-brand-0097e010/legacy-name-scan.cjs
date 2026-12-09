const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const port = +process.argv[2], label = process.argv[3];
const routes = ['/', '/films', '/films/the-truman-show', '/methodology', '/films/the-truman-show?spoilers=full'];
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
  const out = [];
  for (const [w,h,mob] of [[390,844,true],[1440,900,false]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob });
    for (const route of routes) {
      const p = await ctx.newPage();
      await p.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle' });
      await p.waitForTimeout(400);
      const hits = await p.evaluate(() => {
        const out = [];
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const t = walk.currentNode;
          if (!/CAUSTICS/i.test(t.textContent)) continue;
          const el = t.parentElement;
          if (el.closest('script,style,svg title,desc')) continue;
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const visible = cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !el.closest('[hidden],[inert]');
          out.push({ text: t.textContent.replace(/\s+/g, ' ').trim().slice(0, 60), where: el.tagName + '.' + (el.className || '').toString().split(' ')[0], visible });
        }
        const attrs = [];
        for (const el of document.querySelectorAll('[alt],[aria-label],[title]')) {
          for (const a of ['alt', 'aria-label', 'title']) {
            const v = el.getAttribute(a);
            if (v && /CAUSTICS/i.test(v)) attrs.push({ attr: a, v: v.slice(0, 60), tag: el.tagName });
          }
        }
        return { text: out, attrs, totalVisible: out.filter(o => o.visible).length };
      });
      out.push({ vp: w, route, ...hits });
      await p.close();
    }
    await ctx.close();
  }
  console.log(label, JSON.stringify(out));
  await b.close();
})();
