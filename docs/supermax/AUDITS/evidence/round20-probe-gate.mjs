import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const axeSource = readFileSync('/home/user/DeepMovieReview/node_modules/axe-core/axe.min.js', 'utf8');
const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const TARGETS = [
  { id: 'study-kitchen', base: 'http://127.0.0.1:3313', route: '/films/the-truman-show/study/kitchen?spoilers=MAJOR' },
  { id: 'lab-scene-autopsy', base: 'http://127.0.0.1:3111', route: '/labs/scene-autopsy' },
  { id: 'lab-six-lenses', base: 'http://127.0.0.1:3111', route: '/labs/six-lenses' },
];

const init = () => {
  window.__cls = 0; window.__events = [];
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__events.push({ name: e.name, d: Math.round(e.duration), proc: Math.round((e.processingEnd || 0) - (e.processingStart || 0)) }); }).observe({ type: 'event', buffered: true, durationThreshold: 16 }); } catch {}
};

const measure = async (t, width, { reduced = false, interact = false } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const row = { id: t.id, route: t.route, width, reduced };
  try {
    await page.goto(t.base + t.route, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(2200);

    row.dom = await page.evaluate(() => {
      const root = document.querySelector('main') || document.body;
      const text = root.innerText || '';
      return {
        words: (text.match(/[A-Za-zА-Яа-яЁё0-9]+/g) || []).length,
        img: document.querySelectorAll('img').length,
        canvas: document.querySelectorAll('canvas').length,
        fixtures: (text.match(/Character [AB]|Lorem ipsum|TODO|PLACEHOLDER/g) || []).length,
        interactive: root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])').length,
        buttons: root.querySelectorAll('button').length,
        linksToStudy: document.querySelectorAll('a[href*="/study/"]').length,
      };
    });

    if (interact) {
      // Keyboard traversal: how far can a keyboard user get, and is focus visible?
      const stops = [];
      await page.evaluate(() => document.body.focus());
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Tab');
        const s = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return { tag: 'BODY', escaped: true };
          const cs = getComputedStyle(el);
          const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
          return {
            tag: el.tagName, role: el.getAttribute('role') || '',
            label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
            ring, focusVisible: el.matches(':focus-visible'),
            inBlur: !!el.closest('[style*="blur"], [class*="blur"]'),
          };
        });
        stops.push(s);
        if (s.escaped) break;
      }
      const uniq = new Set(stops.filter(s => !s.escaped).map(s => s.tag + '|' + s.label));
      row.keyboard = {
        tabs: stops.length, uniqueStops: uniq.size, escapedToBody: stops.some(s => s.escaped),
        withoutRing: stops.filter(s => !s.escaped && !s.ring).length,
        focusVisibleTrue: stops.filter(s => s.focusVisible).length,
        sample: stops.slice(0, 6).map(s => s.tag + ':' + s.label),
      };

      // Lab INP: drive real interactions, then read Event Timing durations.
      const buttons = await page.$$('main button');
      let clicked = 0;
      for (const b of buttons.slice(0, 10)) {
        try { await b.click({ timeout: 1500 }); clicked++; await page.waitForTimeout(320); } catch {}
      }
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      await page.evaluate(() => window.scrollTo(0, 900)); await page.waitForTimeout(400);
      row.interactions = clicked;
      row.inp = await page.evaluate(() => {
        const ds = (window.__events || []).map(e => e.d).sort((a, b) => a - b);
        if (!ds.length) return { samples: 0 };
        const p = q => ds[Math.min(ds.length - 1, Math.floor(q * ds.length))];
        return { samples: ds.length, p50: p(0.5), p95: p(0.95), max: ds[ds.length - 1],
          worst: (window.__events || []).sort((a, b) => b.d - a.d).slice(0, 3) };
      });
    }

    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(600);
    row.cls = await page.evaluate(() => Number((window.__cls || 0).toFixed(4)));

    if (!reduced) {
      await page.waitForFunction(() => document.documentElement.getAnimations({ subtree: true })
        .filter(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)).length === 0, null, { timeout: 5000 }).catch(() => {});
      await page.addScriptTag({ content: axeSource });
      const res = await page.evaluate(async () => window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
        rules: { 'label-content-name-mismatch': { enabled: true } },
      }));
      row.axe = res.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, target: v.nodes[0]?.target?.join(' ') }));
      row.axeCount = res.violations.length;
      row.axeNodes = res.violations.reduce((s, v) => s + v.nodes.length, 0);
    }
    row.ok = true;
  } catch (e) { row.ok = false; row.error = e.message.split('\n')[0]; }
  await ctx.close();
  return row;
};

const rows = [];
for (const t of TARGETS) {
  const d = await measure(t, 1440, { interact: true }); rows.push(d);
  console.log('1440', t.id, d.ok ? `words=${d.dom.words} img=${d.dom.img} fix=${d.dom.fixtures} cls=${d.cls} axe=${d.axeCount}/${d.axeNodes} kb=${d.keyboard?.uniqueStops} noRing=${d.keyboard?.withoutRing} inp95=${d.inp?.p95} max=${d.inp?.max}` : d.error);
  const m = await measure(t, 390); rows.push(m);
  console.log('390 ', t.id, m.ok ? `words=${m.dom.words} cls=${m.cls} axe=${m.axeCount}/${m.axeNodes}` : m.error);
  const r = await measure(t, 1440, { reduced: true }); rows.push(r);
  console.log('RM  ', t.id, r.ok ? `words=${r.dom.words} canvas=${r.dom.canvas}` : r.error);
}
writeFileSync(join(outDir, "r20-gate.json"), JSON.stringify(rows, null, 2));
await browser.close();
console.log('DONE rows=' + rows.length);
