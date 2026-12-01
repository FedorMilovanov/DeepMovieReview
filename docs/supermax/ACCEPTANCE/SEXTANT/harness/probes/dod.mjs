// SEXTANT probe: Experience Contract DoD — browser-measurable facts (Chromium only).
// Reads <html data-quality-tier|data-graphics-backend|data-experience-mode|data-reduced-motion>,
// counts <details>/<canvas>/controls, inventories `filter: blur(...)` with focusable descendants,
// running WAAPI animations after settle, load CLS.  Ports/routes are explicit; no product code touched.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node dod.mjs   (PORT=4116 by default)
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const PORT = process.env.PORT || '4116';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ROUTES = [
  ['home', '/'], ['film-full', '/films/the-truman-show?spoilers=full'], ['dive-full', '/films/the-truman-show/dive?spoilers=full'],
  ['labs-scene-autopsy', '/labs/scene-autopsy'], ['labs-six-lenses', '/labs/six-lenses'], ['labs-living-frame', '/labs/living-frame'],
];
const MODES = ['auto', 'lite', 'reduced'];
const out = { base: `http://127.0.0.1:${PORT}`, startedAt: new Date().toISOString(), rows: [] };
fs.mkdirSync('/tmp/acc/dod', { recursive: true });
for (const vw of [1440, 390]) for (const [surface, route] of ROUTES) for (const mode of MODES) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference' });
  if (mode === 'lite') await ctx.addInitScript(() => { try { localStorage.setItem('dmr:experience-mode', 'lite'); } catch (e) {} });
  const page = await ctx.newPage(); const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 120)); });
  await page.addInitScript(() => { window.__cls = 0; window.__shifts = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts++; } }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${PORT}${route}`, { waitUntil: 'load' }); await page.waitForTimeout(3500);
  const r = await page.evaluate(() => {
    const root = document.documentElement; const vis = (e) => { const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
    const details = [...document.querySelectorAll('details')]; const canvas = [...document.querySelectorAll('canvas')];
    const controls = [...document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [tabindex]:not([tabindex="-1"])')].filter(vis);
    const blurred = [...document.querySelectorAll('body *')].filter((e) => /blur\(/.test(getComputedStyle(e).filter));
    const blurFocusable = blurred.filter((e) => e.querySelector('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')).map((e) => { const f = e.querySelector('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'); const fb = f.getBoundingClientRect(); return { tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 40), filter: getComputedStyle(e).filter.slice(0, 40), focusable: f.tagName.toLowerCase() + (f.getAttribute('aria-label') ? '[' + f.getAttribute('aria-label').slice(0, 30) + ']' : ''), visible: vis(f), w: Math.round(fb.width), h: Math.round(fb.height) }; });
    const running = document.getAnimations().filter((a) => a.playState === 'running');
    const canvases = canvas.map((c) => { const b = c.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), ariaHidden: c.getAttribute('aria-hidden'), role: c.getAttribute('role'), label: c.getAttribute('aria-label') }; });
    return { tier: root.dataset.qualityTier, backend: root.dataset.graphicsBackend, experienceMode: root.dataset.experienceMode, reduced: root.dataset.reducedMotion, motionPref: root.dataset.motionPreference, words: document.body.innerText.split(/\s+/).filter(Boolean).length, details: details.length, detailsOpen: details.filter((d) => d.open).length, controls: controls.length, canvas: canvases, blurred: blurred.length, blurFocusable, running: running.length, runningDur: running.slice(0, 4).map((a) => { const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null; return t ? Math.round(t.duration) + 'ms/' + t.iterations : '?'; }), cls: Math.round(window.__cls * 10000) / 10000, shifts: window.__shifts, h1: document.querySelectorAll('h1').length, overflowX: document.documentElement.scrollWidth > innerWidth };
  });
  out.rows.push({ vw, surface, mode, ...r, consoleErrors: consoleErrors.length });
  console.log(`${vw} ${surface.padEnd(19)} ${mode.padEnd(8)} tier=${r.tier}/${r.backend} mode=${r.experienceMode} red=${r.reduced} words=${r.words} details=${r.details}/${r.detailsOpen} ctrl=${r.controls} canvas=${r.canvas.length}${r.canvas.map((c) => ' ' + c.w + 'x' + c.h + (c.ariaHidden === 'true' ? '(hidden)' : '')).join('')} blur=${r.blurred}/focusable-in-blur=${r.blurFocusable.length} running=${r.running} ${r.runningDur.join(',')} CLS=${r.cls}/${r.shifts} h1=${r.h1} ovX=${r.overflowX} err=${consoleErrors.length}`);
  await ctx.close();
}
out.finishedAt = new Date().toISOString(); fs.writeFileSync('/tmp/acc/dod/dod.json', JSON.stringify(out, null, 1)); await browser.close(); console.log('written /tmp/acc/dod/dod.json', out.rows.length, 'rows');
