// SEXTANT probe: DIVE investigation grids (channels / lenses) — does a closed <details> panel stretch to the open neighbour's height? Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node divegrid.mjs label:port [label:port …]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
// returns every grid container with >= 2 direct <details> children, with per-panel geometry
const snapshot = () => [...document.querySelectorAll('div, section, ul')].filter((g) => getComputedStyle(g).display === 'grid' && g.querySelectorAll(':scope > details').length >= 2).map((g) => ({
  cls: String(g.className).slice(0, 40), align: getComputedStyle(g).alignItems, cols: getComputedStyle(g).gridTemplateColumns.split(' ').length,
  panels: [...g.querySelectorAll(':scope > details')].map((d) => { const b = d.getBoundingClientRect(); return { open: d.open, h: Math.round(b.height), w: Math.round(b.width), summary: (d.querySelector('summary') ? d.querySelector('summary').textContent : '').trim().replace(/\s+/g, ' ').slice(0, 36) }; }),
}));
const closeAll = (gi) => { const g = snapshotGrids()[gi]; g.querySelectorAll(':scope > details').forEach((d) => { if (d.open) d.open = false; }); };
const snapshotGrids = () => [...document.querySelectorAll('div, section, ul')].filter((g) => getComputedStyle(g).display === 'grid' && g.querySelectorAll(':scope > details').length >= 2);
for (const [label, port] of process.argv.slice(2).map((a) => a.split(':'))) for (const vw of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 } });
  const page = await ctx.newPage(); const resp = await page.goto(`http://127.0.0.1:${port}/films/the-truman-show/dive?spoilers=full`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.addScriptTag({ content: 'window.__snap = ' + snapshot.toString() + '; window.__grids = ' + snapshotGrids.toString() + ';' });
  const grids = await page.evaluate(() => window.__snap());
  console.log(`${label.padEnd(15)} ${vw} http=${resp && resp.status()} grids=${grids.length}`);
  for (let gi = 0; gi < grids.length; gi++) {
    const g = grids[gi];
    console.log(`  [${gi}] cls=${g.cls} align=${g.align} cols=${g.cols} initial: ${g.panels.map((p) => `${p.open ? 'OPEN' : 'closed'} ${p.h}px «${p.summary}»`).join(' | ')}`);
    if (g.cols < 2) { console.log('      (single column — stretch cannot apply)'); continue; }
    // step 1: all closed
    await page.evaluate((i) => { window.__grids()[i].querySelectorAll(':scope > details').forEach((d) => { if (d.open) d.open = false; }); }, gi);
    await page.waitForTimeout(200);
    const allClosed = await page.evaluate((i) => window.__snap()[i].panels.map((p) => p.h), gi);
    // step 2: click summary of panel 0 (user action) → others closed
    await page.evaluate((i) => { window.__grids()[i].querySelectorAll(':scope > details')[0].querySelector('summary').click(); }, gi);
    await page.waitForTimeout(400);
    const one = await page.evaluate((i) => window.__snap()[i].panels, gi);
    const openH = one[0].h; const stretched = one.slice(1).filter((p) => !p.open && p.h > openH / 2);
    console.log(`      allClosed=${allClosed.join('/')} → open#1=${openH}px, others=${one.slice(1).map((p) => p.h).join('/')} STRETCHED=${stretched.length}${stretched.length ? ' («' + stretched[0].summary + '» ' + stretched[0].h + 'px > ' + Math.round(openH / 2) + 'px)' : ''}`);
    // step 3: also click panel 1
    await page.evaluate((i) => { window.__grids()[i].querySelectorAll(':scope > details')[1].querySelector('summary').click(); }, gi);
    await page.waitForTimeout(400);
    const two = await page.evaluate((i) => window.__snap()[i].panels, gi);
    console.log(`      open#1+#2=${two[0].h}/${two[1].h}px, others=${two.slice(2).map((p) => p.h).join('/') || '—'}`);
  }
  await ctx.close();
}
await browser.close();
