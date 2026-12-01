// SEXTANT probe: DIVE no-JS hint under scripts-blocked (GM-02 РЕД.68 request). Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node divehint.mjs label:port [label:port …]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
for (const [label, port] of process.argv.slice(2).map((a) => a.split(':'))) for (const mode of ['nojs', 'scripts-blocked', 'js']) for (const vw of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, javaScriptEnabled: mode !== 'nojs' });
  if (mode === 'scripts-blocked') await ctx.route(/\.js(\?|$)/, (r) => r.abort());
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}/films/the-truman-show/dive?spoilers=full`, { waitUntil: 'load' }); await page.waitForTimeout(2500);
  const r = await page.evaluate(() => { const vis = (e) => { const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0; }; const hints = [...document.querySelectorAll('p, div, span, small')].filter((e) => e.children.length <= 2 && /javascript/i.test(e.textContent || '') && (e.textContent || '').length < 400).map((e) => ({ tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 40), visible: vis(e), text: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 140) })); const inNoscript = !!document.querySelector('noscript'); return { words: document.body.innerText.split(/\s+/).filter(Boolean).length, disabled: document.querySelectorAll('button[disabled], [aria-disabled="true"]').length, buttons: document.querySelectorAll('button').length, details: document.querySelectorAll('details').length, hints, noscriptTagPresent: inNoscript }; });
  const hv = r.hints.filter((h) => h.visible);
  console.log(`${label.padEnd(15)} ${mode.padEnd(16)} ${vw} words=${r.words} disabled=${r.disabled}/${r.buttons} details=${r.details} hintVisible=${hv.length}${hv.length ? ' «' + hv[0].text.slice(0, 90) + '» cls=' + hv[0].cls : ''} noscriptTag=${r.noscriptTagPresent}`);
  await ctx.close();
}
await browser.close();
