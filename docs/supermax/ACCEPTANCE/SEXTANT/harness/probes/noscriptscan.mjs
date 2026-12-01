// SEXTANT probe: <noscript> inventory per route — raw HTML + rendered words under js / no-JS / scripts-blocked (Chromium only).
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node noscriptscan.mjs <base> <label> <routes.json>
// Class 12b: content that lives only in <noscript> is present with JS disabled, but ABSENT when scripts are blocked
// (browser has scripting enabled → <noscript> is not rendered, React never hydrates). Words: main / body.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs');
const pkg = await import(pathToFileURL(path.join(pwDir, '@sparticuz/chromium/build/index.js')).href); const C = pkg.default.executablePath ? pkg.default : pkg;
const [base, label, routesFile] = process.argv.slice(2);
const routes = JSON.parse(fs.readFileSync(routesFile, 'utf8')); const items = Array.isArray(routes) ? routes : routes.routes;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox'] });
const strip = (h) => h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const measure = () => {
  const main = document.querySelector('main') || document.body;
  const ns = [...document.querySelectorAll('noscript')];
  const w = (s) => (s || '').split(/\s+/).filter(Boolean).length;
  return { wordsMain: w(main.innerText), wordsBody: w(document.body.innerText), noscriptTags: ns.length,
    noscriptWithEls: ns.filter((n) => n.children.length > 0).length, noscriptWords: w(ns.map((n) => n.textContent).join(' ')),
    details: document.querySelectorAll('details').length, detailsOpen: [...document.querySelectorAll('details')].filter((d) => d.open).length,
    h1: document.querySelectorAll('h1').length, skeleton: document.querySelectorAll('[class*="keleton"], [class*="placeholder"], [aria-busy="true"]').length };
};
for (const it of items) {
  const p = it.paths[0]; const url = `${base}${p}`;
  let raw = { err: 'fetch failed' };
  try {
    const html = await (await fetch(url)).text();
    const blocks = [...html.matchAll(/<noscript[^>]*>([\s\S]*?)<\/noscript>/g)].map((m) => m[1]);
    const noStyle = (b) => b.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<link[^>]*>/g, '');
    raw = { total: blocks.length, withEls: blocks.filter((b) => /<[a-z][^>]*>/i.test(noStyle(b))).length,
      styleOnly: blocks.filter((b) => /^\s*<style[\s\S]*<\/style>\s*$/.test(b)).length, linkOnly: blocks.filter((b) => /^\s*<link[^>]*>\s*$/.test(b)).length,
      textWords: blocks.map((b) => strip(b).split(/\s+/).filter(Boolean).length) };
  } catch (e) { raw = { err: String(e).slice(0, 60) }; }
  const out = {};
  for (const mode of ['js', 'nojs', 'scripts-blocked']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: mode !== 'nojs' });
    if (mode === 'scripts-blocked') await ctx.route(/\.js(\?|$)/, (r) => r.abort());
    const page = await ctx.newPage(); let resp = null;
    try { resp = await page.goto(url, { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(2000); out[mode] = await page.evaluate(measure); out[mode].http = resp && resp.status(); }
    catch (e) { out[mode] = { err: String(e).slice(0, 80), http: resp && resp.status() }; }
    await ctx.close();
  }
  const g = (m, k) => (out[m] && out[m][k] !== undefined) ? out[m][k] : '?';
  console.log(`${label.padEnd(15)} ${it.surface.padEnd(18)} ${p.slice(0, 40).padEnd(41)} raw=${JSON.stringify(raw)} words(js|nojs|blocked) main=${g('js', 'wordsMain')}|${g('nojs', 'wordsMain')}|${g('scripts-blocked', 'wordsMain')} body=${g('js', 'wordsBody')}|${g('nojs', 'wordsBody')}|${g('scripts-blocked', 'wordsBody')} nsEls=${g('js', 'noscriptWithEls')}|${g('nojs', 'noscriptWithEls')}|${g('scripts-blocked', 'noscriptWithEls')} details=${g('js', 'details')}/${g('js', 'detailsOpen')}|${g('nojs', 'details')}/${g('nojs', 'detailsOpen')}|${g('scripts-blocked', 'details')}/${g('scripts-blocked', 'detailsOpen')} h1=${g('js', 'h1')}|${g('nojs', 'h1')}|${g('scripts-blocked', 'h1')} http=${g('js', 'http')}|${g('nojs', 'http')}|${g('scripts-blocked', 'http')}`);
}
await browser.close();
