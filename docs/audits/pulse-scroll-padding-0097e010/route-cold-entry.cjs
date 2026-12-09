const { chromium } = require('/tmp/bm/node_modules/playwright-core');
const port = process.argv[2], label = process.argv[3] || 'run';
const BASE = `http://127.0.0.1:${port}`;
const out = [];
(async () => {
  const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(e.message));
    const st = () => p.evaluate(() => ({ y: Math.round(scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight) }));

    // A. /films (at 0) -> brand link -> home
    await p.goto(BASE + '/films', { waitUntil: 'networkidle' });
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
    let bb = await (await p.$('a.brand')).boundingBox();
    await p.mouse.click(bb.x + 14, bb.y + bb.height / 2);
    await p.waitForSelector('.observatoryHero', { timeout: 20000 }); await p.waitForTimeout(900);
    const fromFilms = { ...(await st()), heroTop: await p.evaluate(() => Math.round(document.querySelector('.observatoryHero').getBoundingClientRect().top)) };

    // B. /films (at 0) -> card -> film, then brand WITHOUT resetting scroll
    await p.goto(BASE + '/films', { waitUntil: 'networkidle' });
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
    const card = await p.$('a[href="/films/the-truman-show"]');
    const box = await card.boundingBox();
    await p.mouse.click(box.x + 60, box.y + 24);
    await p.waitForSelector('.articleTitle, h1', { timeout: 20000 }); await p.waitForTimeout(900);
    const filmArrival = await st();
    bb = await (await p.$('a.brand')).boundingBox();
    await p.mouse.click(bb.x + 14, bb.y + bb.height / 2);
    await p.waitForSelector('.observatoryHero', { timeout: 20000 }); await p.waitForTimeout(900);
    const filmToHome = { ...(await st()), heroTop: await p.evaluate(() => Math.round(document.querySelector('.observatoryHero').getBoundingClientRect().top)) };

    // C. back/forward: film -> home -> back to film
    await p.goBack(); await p.waitForTimeout(1200);
    const backToFilm = await p.evaluate(() => ({ hash: location.hash, h1Top: Math.round(document.querySelector('.articleTitle, h1')?.getBoundingClientRect().top ?? -1), y: Math.round(scrollY) }));

    // D. in-page outline jump on the film article (real click on outline control, if present)
    await p.goto(BASE + '/films/the-truman-show', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
    const outline = await p.$$('[class*="outlineLink"], [class*="readingOutline"] a');
    let outlineLanding = null;
    if (outline.length > 2) {
      const ob = await outline[2].boundingBox();
      await p.mouse.click(ob.x + 10, ob.y + ob.height / 2); await p.waitForTimeout(1200);
      outlineLanding = await p.evaluate(() => {
        const t = document.querySelector('.filmModule, [class*="filmModule"]');
        const header = document.querySelector('.siteHeader')?.getBoundingClientRect();
        return t ? { top: Math.round(t.getBoundingClientRect().top), headerBottom: Math.round(header?.bottom ?? 0), y: Math.round(scrollY) } : null;
      });
    }
    out.push({ vp: w, fromFilms, filmArrival, filmToHome, backToFilm, outlineCount: outline.length, outlineLanding, errors });
    await ctx.close();
  }
  console.log(label, JSON.stringify(out, null, 1));
  await b.close();
})();
