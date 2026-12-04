import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const PORT = process.env.PORT || '3717';
const LABEL = process.env.LABEL || 'base';
const RUNS = Number(process.env.RUNS || 3);
const ORIGIN = `http://127.0.0.1:${PORT}`;

const ENTRIES = [
  { name: 'top', path: '/films/the-truman-show/article?spoilers=major', target: null },
  { name: 'article-anchor', path: '/films/the-truman-show/article?spoilers=major#truman-article-bonds', target: 'truman-article-bonds' },
  { name: 'evidence-anchor', path: '/films/the-truman-show?spoilers=major#evidence-truman-ev-album', target: 'evidence-truman-ev-album' },
];

const init = () => {
  window.__cls = 0; window.__shifts = [];
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__cls += e.value;
        window.__shifts.push({
          v: +e.value.toFixed(4), t: Math.round(e.startTime),
          src: (e.sources || []).slice(0, 2).map((s) => {
            const n = s.node;
            if (!n) return '?';
            const el = n.nodeType === 1 ? n : n.parentElement;
            if (!el) return '?';
            return el.tagName + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
          }),
        });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
};

const measure = (target) => {
  const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const el = target ? document.getElementById(target) : null;
  const rect = el ? el.getBoundingClientRect() : null;
  const margin = el ? parseFloat(getComputedStyle(el).scrollMarginBlockStart) || 0 : 0;
  const expected = pad + margin;
  const na = document.querySelector('article.articleShell nav.articleOutline');
  const slot = document.getElementById('reading-outline-slot');
  const header = document.querySelector('.siteHeader');
  const shifts = (window.__shifts || []).slice().sort((a, b) => b.v - a.v).slice(0, 3);
  return {
    cls: +(window.__cls || 0).toFixed(4),
    top: rect ? Math.round(rect.top) : null,
    delta: rect ? Math.round(rect.top - expected) : null,
    landed: rect ? (rect.top >= -4 && rect.top < window.innerHeight * 0.6) : null,
    outlineInArticle: na ? Math.round(na.getBoundingClientRect().height) : 0,
    slot: slot ? Math.round(slot.getBoundingClientRect().height) : null,
    header: header ? Math.round(header.getBoundingClientRect().height) : null,
    interLoaded: document.fonts.check('16px "Inter Variable"'),
    oswaldLoaded: document.fonts.check('16px "Oswald Variable"'),
    shifts,
  };
};

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const rows = [];

async function run(width, entry, mode, ctx) {
  const own = !ctx;
  const c = ctx || await browser.newContext({ viewport: { width, height: 900 } });
  if (own) await c.addInitScript(init);
  const p = await c.newPage();
  let err = null;
  p.on('pageerror', (e) => { err = e.message.slice(0, 120); });
  const row = { label: LABEL, width, entry: entry.name, mode };
  try {
    await p.goto(ORIGIN + entry.path, { waitUntil: 'load', timeout: 45000 });
    await p.waitForTimeout(2800);
    Object.assign(row, await p.evaluate(measure, entry.target));
  } catch (e) { row.error = e.message.split('\n')[0]; }
  row.err = err;
  await p.close();
  if (own) await c.close();
  return row;
}

for (const width of [390, 1440]) {
  for (const entry of ENTRIES) {
    for (let i = 0; i < RUNS; i++) {
      const r = await run(width, entry, 'cold');
      rows.push(r);
      console.log(`${LABEL} ${width} ${entry.name.padEnd(15)} cold#${i + 1} cls=${r.cls} delta=${r.delta} landed=${r.landed} outline=${r.outlineInArticle} slot=${r.slot} hdr=${r.header} inter=${r.interLoaded} err=${r.err}`);
    }
    const warmCtx = await browser.newContext({ viewport: { width, height: 900 } });
    await warmCtx.addInitScript(init);
    for (let i = 0; i < RUNS; i++) {
      const r = await run(width, entry, 'warm', warmCtx);
      rows.push(r);
      console.log(`${LABEL} ${width} ${entry.name.padEnd(15)} warm#${i + 1} cls=${r.cls} delta=${r.delta} landed=${r.landed} outline=${r.outlineInArticle} slot=${r.slot} hdr=${r.header} inter=${r.interLoaded} err=${r.err}`);
    }
    await warmCtx.close();
  }
}

writeFileSync(join(outDir, `r26-matrix-${LABEL}.json`), JSON.stringify(rows, null, 2));
const worst = {};
for (const r of rows) {
  const k = `${r.width}/${r.entry}`;
  worst[k] = Math.max(worst[k] ?? 0, r.cls ?? 0);
}
console.log('WORST CLS PER CELL:', JSON.stringify(worst));
const land = rows.filter((r) => r.entry !== 'top');
console.log('LANDINGS OK:', land.filter((r) => r.landed).length, '/', land.length);
await browser.close();
