// SEXTANT diag: blocked vs hydrated positions on film-full (why do sections shift at hydration?). Chromium only.
// usage: node liftdiag.mjs <label:port> [<path>]
const [labelPort, route = '/films/the-truman-show?spoilers=full', widthArg = '390'] = process.argv.slice(2); const W = Number(widthArg); const [label, port] = labelPort.split(':');
const pwDir = '/tmp/arena-browser/node_modules';
const { chromium } = await import(pwDir + '/playwright/index.mjs');
const pkg = await import(pwDir + '/@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox'] });
const ev = () => {
  const q = (s) => document.querySelector(s); const top = (e) => e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; const h = (e) => e ? Math.round(e.getBoundingClientRect().height) : null;
  const secs = [...document.querySelectorAll('article section[id], main section[id]')];
  const f = q('.articleOutlineFallback');
  const header = q('header.siteHeader');
  const kids = header ? [...header.children].map((k) => `${k.tagName.toLowerCase()}.${(k.className || '').toString().split(' ')[0]}:${h(k)}`) : null;
  return { headerH: h(header), headerKids: kids, mainTop: top(q('main')), articleTop: top(q('article')), h1Top: top(q('h1')), firstSec: secs[0] ? [secs[0].id, top(secs[0])] : null, secCount: secs.length, footerTop: top(q('article footer')), fallback: f ? [f.tagName, h(f), top(f), getComputedStyle(f).display, f.open] : null, fallbackParent: f ? f.parentElement.tagName.toLowerCase() : null, plateH: h(q('.filmEntryPlate')), docH: document.documentElement.scrollHeight };
};
for (const blocked of [true, false]) {
  const c = await browser.newContext({ viewport: { width: W, height: W === 1440 ? 900 : 844 } });
  if (blocked) await c.route(/./, (r) => ['script'].includes(r.request().resourceType()) ? r.abort() : r.continue());
  const pg = await c.newPage(); await pg.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load' }); await pg.waitForTimeout(blocked ? 1500 : 3500);
  console.log(label, blocked ? 'blocked' : 'js     ', JSON.stringify(await pg.evaluate(ev))); await c.close();
}
await browser.close();
