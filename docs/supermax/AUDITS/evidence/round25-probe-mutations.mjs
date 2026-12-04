import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
const page = await ctx.newPage();

// Record every structural mutation with a signature of the node and its parent,
// plus the document height delta at that moment. Attribute the -468px shrink.
await page.addInitScript(() => {
  window.__muts = [];
  const sig = (n) => {
    if (!n || n.nodeType !== 1) return n ? n.nodeName : '?';
    return n.tagName + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.split(' ').slice(0, 2).join('.') : '');
  };
  const path = (n) => { const p = []; let c = n; for (let i = 0; i < 4 && c && c.nodeType === 1; i++) { p.unshift(sig(c)); c = c.parentElement; } return p.join(' > '); };
  const start = performance.now();
  const obs = new MutationObserver((records) => {
    for (const r of records) {
      const t = Math.round(performance.now() - start);
      if (r.type === 'childList') {
        for (const n of r.addedNodes) if (n.nodeType === 1) window.__muts.push({ t, kind: 'add', node: sig(n), parent: path(r.target), h: Math.round(n.getBoundingClientRect?.().height || 0) });
        for (const n of r.removedNodes) if (n.nodeType === 1) window.__muts.push({ t, kind: 'remove', node: sig(n), parent: path(r.target), h: 0 });
      } else if (r.type === 'attributes') {
        window.__muts.push({ t, kind: 'attr:' + r.attributeName, node: sig(r.target), parent: path(r.target), old: (r.oldValue || '').slice(0, 40), now: (r.target.getAttribute(r.attributeName) || '').slice(0, 40) });
      }
    }
  });
  const boot = () => obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'open', 'style', 'data-state', 'aria-expanded'] });
  if (document.documentElement) boot(); else addEventListener('DOMContentLoaded', boot, { once: true });
});

await page.goto('http://127.0.0.1:3313/films/the-truman-show?spoilers=major#truman-article-bonds', { waitUntil: 'commit' });
await page.waitForTimeout(3000);
const muts = await page.evaluate(() => window.__muts || []);
const adds = muts.filter(m => m.kind === 'add');
const removes = muts.filter(m => m.kind === 'remove');
const attrs = muts.filter(m => m.kind.startsWith('attr'));
console.log('total mutations:', muts.length, '| adds:', adds.length, '| removes:', removes.length, '| attrs:', attrs.length);

const tally = (arr, key) => {
  const m = new Map();
  for (const x of arr) { const k = x[key] + ' :: ' + (x.parent || ''); m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
};
console.log('\nTOP ADDED (node :: parent):'); tally(adds, 'node').forEach(([k, v]) => console.log('  ' + v + 'x ' + k));
console.log('\nTOP REMOVED:'); tally(removes, 'node').forEach(([k, v]) => console.log('  ' + v + 'x ' + k));
console.log('\nTOP ATTRIBUTE CHANGES:');
tally(attrs, 'node').forEach(([k, v]) => console.log('  ' + v + 'x ' + k));
console.log('\nATTR EXAMPLES (class/open/hidden changes in 300-900ms):');
attrs.filter(m => m.t > 250 && m.t < 950 && (m.kind === 'attr:class' || m.kind === 'attr:open' || m.kind === 'attr:hidden')).slice(0, 14)
  .forEach(m => console.log('  ' + m.t + 'ms ' + m.kind + ' ' + m.node + ' [' + m.old + '] -> [' + m.now + ']'));
console.log('\nBIG ADDED NODES (h>=100):');
adds.filter(m => m.h >= 100).slice(0, 12).forEach(m => console.log('  ' + m.t + 'ms h=' + m.h + ' ' + m.node + ' in ' + m.parent));
writeFileSync(join(outDir, "r25-mutations.json"), JSON.stringify({ counts: { total: muts.length, adds: adds.length, removes: removes.length, attrs: attrs.length }, muts }, null, 2));
await browser.close();
