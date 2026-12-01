// SEXTANT probe: load CLS (PerformanceObserver layout-shift, no recent input) + font requests, per route/viewport. Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node loadcls.mjs <base> <label> <path> [<path> …]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const [base, label, ...routes] = process.argv.slice(2);
for (const route of routes) for (const vw of [390, 1440]) for (const rep of [1, 2, 3]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 } });
  await ctx.addInitScript(() => { window.__cls = 0; window.__shifts = []; try { const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (e.hadRecentInput) continue; window.__cls += e.value; const s = (e.sources || []).map((x) => { const n = x.node; const el = n && n.nodeType === 1 ? n : n && n.parentElement; return el ? (el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '')) : '?'; }).slice(0, 3); window.__shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), s }); } }); po.observe({ type: 'layout-shift', buffered: true }); } catch (err) { window.__clsErr = String(err); } });
  const page = await ctx.newPage(); const t0 = Date.now();
  await page.goto(base + route, { waitUntil: 'load', timeout: 60000 }); const loadMs = Date.now() - t0;
  await page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true)).catch(() => {});
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => { const fonts = performance.getEntriesByType('resource').filter((e) => /\.woff2?(\?|$)/.test(e.name)); const preloads = [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => (l.getAttribute('href') || '').split('/').pop()); const byName = {}; for (const f of fonts) { const k = f.name.split('/').pop().split('?')[0]; byName[k] = (byName[k] || 0) + 1; } return { cls: +window.__cls.toFixed(4), clsErr: window.__clsErr || null, shifts: window.__shifts.sort((a, b) => b.v - a.v).slice(0, 3), fontReqs: fonts.length, fontBytes: fonts.reduce((a, f) => a + (f.transferSize || f.encodedBodySize || 0), 0), fontDuplicates: Object.entries(byName).filter(([, n]) => n > 1).map(([k, n]) => k + '×' + n), preloads: preloads.length, preloadNames: preloads.slice(0, 8), words: document.body.innerText.split(/\s+/).filter(Boolean).length, details: document.querySelectorAll('details').length }; });
  console.log(`${label.padEnd(15)} ${route.slice(0, 44).padEnd(45)} ${String(vw).padEnd(5)} rep${rep} load=${loadMs}ms CLS=${r.cls} shifts=${JSON.stringify(r.shifts)} fonts=${r.fontReqs}/${r.fontBytes}B dup=${JSON.stringify(r.fontDuplicates)} preload=${r.preloads} ${JSON.stringify(r.preloadNames)} words=${r.words} details=${r.details}${r.clsErr ? ' ERR=' + r.clsErr : ''}`);
  await ctx.close();
}
await browser.close();
