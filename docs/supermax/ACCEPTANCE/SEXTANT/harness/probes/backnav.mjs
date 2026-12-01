// SEXTANT probe: real user routes with storage and back/forward navigation (owner 7298572909: «storage/back-navigation»).
// Usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node backnav.mjs <base> <label>
// Chromium-only. Read-only for the app: clicks real links, toggles the quality control, cleans its storage key.
// Marks: every step records url / words / visible <details> / scrollY / nav type / CLS (PerformanceObserver) / console+page errors.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const pwDir = process.env.PW || '/tmp/arena-browser/node_modules';
const imp = async (rel) => { const p = path.join(pwDir, rel); try { return await import(pathToFileURL(p).href); } catch (e) { console.error(`cannot import ${p}: ${e.message}`); process.exit(2); } };
const { chromium } = await imp('playwright/index.mjs');
const chromiumPkg = await imp('@sparticuz/chromium/build/index.js');
const C = chromiumPkg.default && typeof chromiumPkg.default.executablePath === 'function' ? chromiumPkg.default : chromiumPkg;

const [base, label] = process.argv.slice(2);
if (!base || !label) { console.error('usage: backnav.mjs <base> <label>'); process.exit(2); }
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: Number(process.env.BACKNAV_VW || 1440), height: Number(process.env.BACKNAV_VH || 900) } });
await ctx.addInitScript(() => {
  window.__cls = 0; window.__shifts = [];
  // attribution.node may be a Text node (no tagName) — never let the probe itself throw into the page
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (e.hadRecentInput) continue; try { window.__cls += e.value; window.__shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), src: (e.sources || []).map((a) => a.node ? ((a.node.nodeName || '?').toLowerCase() + (a.node.nodeType === 1 ? '.' + String(a.node.className || '').split(' ')[0] : '')) : '?').slice(0, 3) }); } catch {} } }).observe({ type: 'layout-shift', buffered: true }); } catch {}
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`console.${m.type()}: ${m.text().slice(0, 160)}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 160)}`));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()} ${new URL(r.url()).pathname}`); });

const snap = async (step, note = '') => {
  await page.waitForLoadState('load'); await page.waitForTimeout(1500);
  const s = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const ctrl = document.querySelector('.spoilerControl');
    const current = ctrl ? [...ctrl.querySelectorAll('a')].filter((a) => a.getAttribute('aria-current') === 'page' || a.getAttribute('aria-current') === 'true').map((a) => a.textContent.trim()) : [];
    const q = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0);
    const qc = document.querySelector('details.experienceControls, details:has(summary .experienceControlMode)');
    return {
      url: location.pathname + location.search + location.hash, navType: nav ? nav.type : null, h1: (document.querySelector('h1') || {}).textContent || null,
      words: (document.body.innerText || '').split(/\s+/).filter(Boolean).length,
      detailsOpen: q('details[open]').length, detailsTotal: document.querySelectorAll('details').length,
      spoilerCtrl: ctrl ? { label: ctrl.getAttribute('aria-label'), current, links: [...ctrl.querySelectorAll('a')].map((a) => a.textContent.trim() + '→' + (a.getAttribute('href') || '').replace(/^.*\?/, '?')) } : null,
      toNone: q('a[href*="spoilers=none" i]').length, toFull: q('a[href*="spoilers=full" i]').length,
      quality: qc ? { summary: qc.querySelector('summary') ? qc.querySelector('summary').innerText.replace(/\s+/g, ' ').trim() : null, open: qc.open } : null,
      scrollY: Math.round(window.scrollY), scrollRestoration: history.scrollRestoration, historyLength: history.length,
      cls: +window.__cls.toFixed(4), shifts: window.__shifts.slice(-5), stored: Object.fromEntries(Object.keys(localStorage).map((k) => [k, String(localStorage.getItem(k)).slice(0, 60)])),
    };
  });
  const row = { step, note, ...s, errorsSoFar: errors.length };
  rows.push(row);
  console.log(`${step.padEnd(26)} ${s.navType || '-'} url=${s.url} words=${s.words} details=${s.detailsOpen}/${s.detailsTotal} scrollY=${s.scrollY} cls=${s.cls} ctrl=${s.spoilerCtrl ? (s.spoilerCtrl.current.join('|') || 'none-current') : '-'} toNone=${s.toNone} toFull=${s.toFull} q=${s.quality ? s.quality.summary : '-'} hist=${s.historyLength}`);
  return s;
};
const rows = [];
const click = async (sel) => { const el = page.locator(sel).first(); if (await el.count() === 0) return false; await el.click(); await page.waitForLoadState('load'); return true; };

// ---------- Scenario A: spoiler ladder → Reader → Back → Forward → Home → Back ----------
await page.goto(`${base}/films/the-truman-show`, { waitUntil: 'load' });
await snap('A1 film NONE');
// Where is the level control? On both lines it sits inside the collapsed <details id="film-evidence-appendix"> — the user must open it first.
// Visibility is decided by Playwright (Chromium gives closed-<details> content a layout box, so rect tests lie).
const fullLink = page.locator('.spoilerControl a[href*="spoilers=full" i]').first();
const ctrlState = await page.evaluate(() => { const a = document.querySelector('.spoilerControl a[href*="spoilers=full" i]'); if (!a) return { found: false }; const d = a.closest('details'); return { found: true, href: a.getAttribute('href'), insideDetails: d ? (d.id || String(d.className).split(' ')[0]) : null, detailsOpen: d ? d.open : null, detailsSummary: d && d.querySelector(':scope > summary') ? d.querySelector(':scope > summary').innerText.replace(/\s+/g, ' ').slice(0, 50) : null, checkVisibility: a.checkVisibility ? a.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true }) : null }; });
ctrlState.playwrightVisible = (await fullLink.count()) ? await fullLink.isVisible() : false;
console.log('   level control:', JSON.stringify(ctrlState));
let howFull = 'direct URL';
if (ctrlState.found && ctrlState.playwrightVisible) { await fullLink.click(); howFull = 'via spoilerControl link (visible on load)'; }
else if (ctrlState.found && ctrlState.insideDetails) {
  await page.locator(`details#${ctrlState.insideDetails} > summary`).first().click(); await page.waitForTimeout(400);
  if (await fullLink.isVisible()) { await fullLink.click(); howFull = `opened details#${ctrlState.insideDetails} («${ctrlState.detailsSummary}») → clicked FULL link`; }
  else { await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: 'load' }); howFull = 'control still hidden after opening details → direct URL'; }
}
else { await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: 'load' }); howFull = 'no level control on this build → direct URL'; }
const a2 = await snap('A2 film FULL', howFull);
await page.evaluate((y) => window.scrollTo(0, y), Math.round(1800)); await page.waitForTimeout(400);
const scrollBefore = await page.evaluate(() => Math.round(window.scrollY));
const readerHref = await page.evaluate(() => { const a = [...document.querySelectorAll('a')].find((x) => /\/article/.test(x.getAttribute('href') || '') && /spoilers=full/i.test(x.getAttribute('href') || '') && x.getBoundingClientRect().width > 0); return a ? a.getAttribute('href') : null; });
if (readerHref) { await page.locator(`a[href="${readerHref}"]`).first().click(); } else { await page.goto(`${base}/films/the-truman-show/article?spoilers=full`, { waitUntil: 'load' }); }
await snap('A3 reader FULL', readerHref ? `via in-page link ${readerHref}` : 'no visible film→reader link with spoilers=full → direct URL');
const clsA3 = rows[rows.length - 1].cls;
await page.goBack(); const a4 = await snap('A4 BACK → film FULL', `scrollY before leaving=${scrollBefore}`);
await page.goForward(); const a5 = await snap('A5 FORWARD → reader FULL');
// header brand → home, then back
const brand = await page.evaluate(() => { const a = document.querySelector('header a[href="/"], a[aria-label*="глав"], a.siteBrand, a.brand'); return a ? a.getAttribute('href') : null; });
if (brand !== null) { await page.locator('header a[href="/"], a.siteBrand, a.brand').first().click(); } else { await page.goto(`${base}/`, { waitUntil: 'load' }); }
await snap('A6 home', brand !== null ? 'via header brand link' : 'no header brand link → direct URL');
await page.goBack(); await snap('A7 BACK → reader FULL');

// ---------- Scenario B: quality control → storage → reload → navigate → back ----------
await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: 'load' });
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(500);
const b1 = await snap('B1 film FULL (storage empty)');
const hasQC = await page.locator('details:has(summary .experienceControlMode)').count();
if (hasQC) {
  await page.locator('details:has(summary .experienceControlMode) summary').first().click(); await page.waitForTimeout(300);
  const options = await page.evaluate(() => [...document.querySelectorAll('details:has(summary .experienceControlMode) button, details:has(summary .experienceControlMode) [role="radio"], details:has(summary .experienceControlMode) label')].map((b) => b.innerText.replace(/\s+/g, ' ').trim().slice(0, 40)));
  console.log('   quality options:', JSON.stringify(options));
  const lite = page.locator('details:has(summary .experienceControlMode) button, details:has(summary .experienceControlMode) [role="radio"], details:has(summary .experienceControlMode) label').filter({ hasText: /Lite/i }).first();
  if (await lite.count()) { await lite.click(); await page.waitForTimeout(500); } else console.log('   no Lite option');
  await snap('B2 after choosing Lite', JSON.stringify(options));
  await page.reload({ waitUntil: 'load' }); await snap('B3 reload');
  await page.goto(`${base}/`, { waitUntil: 'load' }); await snap('B4 home');
  await page.goBack(); await snap('B5 BACK → film FULL');
  await page.evaluate(() => localStorage.removeItem('dmr:experience-mode'));
} else { console.log('   no quality control on this build'); }

await browser.close();
fs.writeFileSync(process.env.BACKNAV_OUT || `/tmp/acc/backnav-${label}.json`, JSON.stringify({ base, label, rows, errors }, null, 1));
console.log(`errors: ${errors.length}`); for (const e of errors.slice(0, 8)) console.log('  ', e);
