import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const TARGETS = [
  { id: 'study-kitchen', base: 'http://127.0.0.1:3313', route: '/films/the-truman-show/study/kitchen?spoilers=MAJOR' },
  { id: 'lab-scene-autopsy', base: 'http://127.0.0.1:3111', route: '/labs/scene-autopsy' },
  { id: 'lab-six-lenses', base: 'http://127.0.0.1:3111', route: '/labs/six-lenses' },
];
const init = () => {
  window.__ev = []; window.__shifts = [];
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__ev.push({ name: e.name, d: Math.round(e.duration), iid: e.interactionId || 0, proc: Math.round((e.processingEnd || 0) - (e.processingStart || 0)) }); }).observe({ type: 'event', buffered: true, durationThreshold: 16 }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) { if (e.hadRecentInput) continue; window.__shifts.push({ v: Number(e.value.toFixed(4)), t: Math.round(e.startTime), src: (e.sources || []).map(s => ({ node: s.node ? (s.node.tagName || '') + (s.node.id ? '#' + s.node.id : '') + (s.node.className && typeof s.node.className === 'string' ? '.' + s.node.className.split(' ').slice(0, 2).join('.') : '') : 'unknown', from: s.previousRect ? [s.previousRect.x, s.previousRect.y, s.previousRect.width, s.previousRect.height] : null, to: s.currentRect ? [s.currentRect.x, s.currentRect.y, s.currentRect.width, s.currentRect.height] : null })) }); } }).observe({ type: 'layout-shift', buffered: true }); } catch {}
};

const out = [];
for (const t of TARGETS) {
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(init);
    const page = await ctx.newPage();
    const row = { id: t.id, width };
    try {
      await page.goto(t.base + t.route, { waitUntil: 'load', timeout: 45000 });
      await page.waitForTimeout(2500);
      const buttons = await page.$$('main button');
      let clicked = 0;
      for (const b of buttons.slice(0, 8)) { try { await b.click({ timeout: 1500 }); clicked++; await page.waitForTimeout(350); } catch {} }
      for (const k of ['Tab', 'Enter', 'Escape', 'ArrowRight']) { await page.keyboard.press(k); await page.waitForTimeout(250); }
      await page.evaluate(() => window.scrollTo(0, 800)); await page.waitForTimeout(500);
      row.clicked = clicked;
      row.data = await page.evaluate(() => {
        const all = window.__ev || [];
        const discrete = all.filter(e => e.iid > 0);
        const byInteraction = new Map();
        for (const e of discrete) byInteraction.set(e.iid, Math.max(byInteraction.get(e.iid) || 0, e.d));
        const ds = [...byInteraction.values()].sort((a, b) => a - b);
        const p = q => ds.length ? ds[Math.min(ds.length - 1, Math.floor(q * ds.length))] : null;
        const hover = all.filter(e => e.iid === 0);
        return {
          allEvents: all.length, discreteEvents: discrete.length, interactions: ds.length,
          inpP50: p(0.5), inpP95: p(0.95), inpMax: ds.length ? ds[ds.length - 1] : null,
          worstDiscrete: discrete.sort((a, b) => b.d - a.d).slice(0, 3),
          hoverMax: hover.length ? Math.max(...hover.map(e => e.d)) : null,
          cls: Number((window.__shifts || []).reduce((s, x) => s + x.v, 0).toFixed(4)),
          topShifts: (window.__shifts || []).sort((a, b) => b.v - a.v).slice(0, 4),
        };
      });
      row.ok = true;
    } catch (e) { row.ok = false; row.error = e.message.split('\n')[0]; }
    await ctx.close();
    out.push(row);
    console.log(t.id, width, row.ok ? `interactions=${row.data.interactions} inpP95=${row.data.inpP95} inpMax=${row.data.inpMax} hoverMax=${row.data.hoverMax} cls=${row.data.cls}` : row.error);
  }
}
writeFileSync(join(outDir, "r20-inp-cls.json"), JSON.stringify(out, null, 2));
await browser.close();
console.log('DONE');
