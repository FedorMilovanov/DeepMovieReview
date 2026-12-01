// SEXTANT probe: hydration "lift" (N15 class, docs/09 §38) — compare landmark positions between scripts-blocked
// (SSR HTML persists, transient !hydrated blocks still present) and js (hydrated, transient blocks removed).
// Reports: document height delta, removed blocks (present in blocked, absent in js, height>0) and the first/last shifted
// elements (|Δtop| ≥ 2px). Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node hydratedlift.mjs <label:port> <surface=path> [...]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs');
const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox'] });
const [labelPort, ...surfaces] = process.argv.slice(2); const [label, port] = labelPort.split(':');
const collect = () => {
  const key = (e) => { const parts = []; let n = e; for (let i = 0; i < 3 && n && n !== document.body; i++, n = n.parentElement) parts.unshift(n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.') : '')); return parts.join('>') + '|' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40); };
  const out = {};
  for (const e of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META', 'TITLE'].includes(e.tagName)) continue;
    const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    const k = key(e); if (out[k]) continue; // keep first
    out[k] = { top: Math.round(r.top + scrollY), h: Math.round(r.height), text: (e.children.length === 0 ? (e.textContent || '').trim().slice(0, 50) : '') };
  }
  return { docH: document.documentElement.scrollHeight, els: out };
};
for (const s of surfaces) {
  const surface = s.slice(0, s.indexOf('=')); const p = s.slice(s.indexOf('=') + 1); const url = `http://127.0.0.1:${port}${p}`;
  const res = {};
  for (const mode of ['scripts-blocked', 'js']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: true });
    if (mode === 'scripts-blocked') await ctx.route(/\.js(\?|$)/, (r) => r.abort());
    const page = await ctx.newPage(); await page.goto(url, { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(3500);
    res[mode] = await page.evaluate(collect); await ctx.close();
  }
  const B = res['scripts-blocked'].els, J = res.js.els;
  const removed = Object.keys(B).filter((k) => !J[k] && B[k].h >= 8).map((k) => ({ h: B[k].h, top: B[k].top, k: k.slice(0, 90), text: B[k].text }));
  const shifted = Object.keys(B).filter((k) => J[k] && Math.abs(J[k].top - B[k].top) >= 2).map((k) => ({ d: J[k].top - B[k].top, k: k.slice(0, 80), text: B[k].text }));
  const added = Object.keys(J).filter((k) => !B[k] && J[k].h >= 8).map((k) => ({ h: J[k].h, top: J[k].top, k: k.slice(0, 90), text: J[k].text }));
  const deltas = {}; for (const sh of shifted) deltas[sh.d] = (deltas[sh.d] || 0) + 1;
  console.log(`${label.padEnd(14)} ${surface.padEnd(12)} docH blocked=${res['scripts-blocked'].docH} js=${res.js.docH} Δ=${res.js.docH - res['scripts-blocked'].docH} | removed=${removed.length} ${JSON.stringify(removed.slice(0, 4))} | added=${added.length} ${JSON.stringify(added.slice(0, 2))} | shifted=${shifted.length} deltas=${JSON.stringify(deltas)} first=${JSON.stringify(shifted.slice(0, 2))}`);
}
await browser.close();
