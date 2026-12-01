// SEXTANT probe: SceneStudy no-JS fallback (`.studyNoScript`) under js / nojs / scripts-blocked. Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node studynoscript.mjs label:port [label:port …]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const measure = () => {
  const vis = (e) => { if (!e) return false; const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
  const words = (e) => (e ? e.innerText : '').split(/\s+/).filter(Boolean).length;
  const ns = document.querySelector('.studyNoScript');
  const hints = [...document.querySelectorAll('p, div, span, small')].filter((e) => e.children.length <= 2 && /javascript/i.test(e.textContent || '') && (e.textContent || '').length < 400 && vis(e));
  const shutters = [...document.querySelectorAll('.studyShutter')];
  return {
    wordsMain: words(document.querySelector('main')), wordsBody: words(document.body),
    noScriptPresent: !!ns, noScriptVisible: vis(ns), noScriptArticles: ns ? ns.querySelectorAll('article').length : null,
    noScriptWords: ns ? words(ns) : null, inNoscriptTag: !!(ns && ns.closest('noscript')),
    hintVisible: hints.length, hintText: hints[0] ? hints[0].textContent.trim().replace(/\s+/g, ' ').slice(0, 120) : '',
    shutters: shutters.length, shuttersOpen: shutters.filter((s) => s.open).length,
    noscriptTags: document.querySelectorAll('noscript').length,
  };
};
for (const [label, port] of process.argv.slice(2).map((a) => a.split(':'))) for (const vw of [390, 1440]) for (const mode of ['js', 'nojs', 'scripts-blocked']) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, javaScriptEnabled: mode !== 'nojs' });
  if (mode === 'scripts-blocked') await ctx.route(/\.js(\?|$)/, (r) => r.abort());
  const page = await ctx.newPage(); const resp = await page.goto(`http://127.0.0.1:${port}/films/the-truman-show/study/kitchen?spoilers=full`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2500);
  let r; try { r = await page.evaluate(measure); } catch { r = { evaluate: 'unavailable (javaScriptEnabled=false)' }; }
  if (mode === 'js' && r.shutters && r.shutters.length > 1) {
    // click the 2nd shutter's summary, as VERNIER did; does it toggle?
    r.click2 = await page.evaluate(() => { const s = document.querySelectorAll('.studyShutter')[1]; const sum = s.querySelector('summary'); const before = s.open; sum.click(); return new Promise((res) => setTimeout(() => res({ before, after: s.open, toggled: s.open !== before }), 300)); });
  }
  console.log(`${label.padEnd(15)} ${mode.padEnd(16)} ${vw} http=${resp && resp.status()} ${JSON.stringify(r)}`);
  await ctx.close();
}
await browser.close();
