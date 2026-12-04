import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const ORIGIN = process.env.ORIGIN || 'http://127.0.0.1:3717';
const ROUTES = [
  '/', '/films', '/films/the-truman-show?spoilers=major', '/films/the-truman-show/article?spoilers=major',
  '/films/the-truman-show/making', '/methodology',
  '/labs/living-frame', '/labs/moral-lens', '/labs/narrative-permission',
  '/labs/relationship-observatory', '/labs/scene-autopsy', '/labs/six-lenses',
];

const init = () => {
  window.__entry = 0; window.__read = 0; window.__phase = 'entry'; window.__shifts = [];
  window.__long = []; window.__inp = [];
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.hadRecentInput) continue;
        if (window.__phase === 'entry') window.__entry += e.value; else window.__read += e.value;
        window.__shifts.push({
          phase: window.__phase, v: +e.value.toFixed(4), t: Math.round(e.startTime),
          src: (e.sources || []).slice(0, 2).map((s) => {
            const n = s.node; const el = n && n.nodeType === 1 ? n : n && n.parentElement;
            if (!el) return '?';
            const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
            return el.tagName + (el.id ? '#' + el.id : '') + (c ? '.' + c : '');
          }),
        });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); } catch {}
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (e.interactionId > 0) window.__inp.push({ id: e.interactionId, d: Math.round(e.duration), name: e.name });
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch {}
};

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const rows = [];
for (const width of [390, 1440]) {
  for (const route of ROUTES) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(init);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 140)));
    const row = { width, route };
    try {
      await p.goto(ORIGIN + route, { waitUntil: 'load', timeout: 45000 });
      await p.waitForTimeout(2600);
      row.entry = await p.evaluate(() => ({
        cls: +window.__entry.toFixed(4),
        imgs: [...document.images].length,
        imgsNoDims: [...document.images].filter((i) => !(i.getAttribute('width') && i.getAttribute('height')) && !(getComputedStyle(i).aspectRatio && getComputedStyle(i).aspectRatio !== 'auto')).length,
        imgsLazy: [...document.images].filter((i) => i.loading === 'lazy').length,
        height: Math.round(document.documentElement.scrollHeight),
      }));
      // Reading phase: scroll the whole page the way a reader would.
      await p.evaluate(() => { window.__phase = 'read'; });
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        await p.evaluate((f) => window.scrollTo({ top: document.documentElement.scrollHeight * f, behavior: 'instant' }), i / steps);
        await p.waitForTimeout(220);
      }
      await p.waitForTimeout(600);
      row.reading = await p.evaluate(() => ({ cls: +window.__read.toFixed(4), longTasks: window.__long.length, longTotal: window.__long.reduce((a, b) => a + b, 0) }));
      row.shifts = await p.evaluate(() => window.__shifts.slice().sort((a, b) => b.v - a.v).slice(0, 4));
    } catch (e) { row.error = String(e).split('\n')[0]; }
    row.errs = errs;
    rows.push(row);
    console.log(`${width} ${route.padEnd(46)} entry=${row.entry?.cls} read=${row.reading?.cls} imgs=${row.entry?.imgs}/${row.entry?.imgsNoDims}nodims h=${row.entry?.height} long=${row.reading?.longTotal}ms errs=${errs.length}`);
    if (row.shifts?.length) for (const s of row.shifts.slice(0, 2)) console.log(`      ${s.phase} ${s.v} @${s.t}ms ${JSON.stringify(s.src)}`);
    await ctx.close();
  }
}
writeFileSync(join(outDir, "r27-routes.json"), JSON.stringify(rows, null, 2));
await browser.close();
