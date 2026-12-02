import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const SELS = ['.breadcrumbs', '.sectionIndex', '.articleTitle', '.articleSpoilerBar', '.spoilerControl',
  '.spoilerOptions', '.articleStandfirst', '.articleByline', '.articleHeader', '.siteHeader', '.articleOutlineFallback'];

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = [];
for (const blockFonts of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  if (blockFonts) await ctx.route('**/*.woff2', (r) => r.abort());
  await ctx.addInitScript(() => {
    window.__cls = 0; window.__sh = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (!e.hadRecentInput) { window.__cls += e.value; window.__sh.push({ v: +e.value.toFixed(4), t: Math.round(e.startTime) }); } } }).observe({ type: 'layout-shift', buffered: true });
  });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:3717/films/the-truman-show/article?spoilers=major', { waitUntil: 'commit', timeout: 45000 });
  const samples = [];
  for (let i = 0; i < 16; i++) {
    const s = await p.evaluate((sels) => {
      const g = {};
      for (const sel of sels) { const el = document.querySelector(sel); g[sel] = el ? Math.round(el.getBoundingClientRect().height) : null; }
      return { t: Math.round(performance.now()), g, fonts: document.fonts.status, cls: +(window.__cls || 0).toFixed(4) };
    }, SELS).catch(() => null);
    if (s) samples.push(s);
    await p.waitForTimeout(60);
  }
  const shifts = await p.evaluate(() => window.__sh);
  out.push({ blockFonts, samples, shifts });
  console.log(`\n=== blockFonts=${blockFonts} ===`);
  let prev = null;
  for (const s of samples) {
    const changed = prev ? Object.keys(s.g).filter((k) => s.g[k] !== prev.g[k]).map((k) => `${k}:${prev.g[k]}->${s.g[k]}`) : ['(first)'];
    console.log(`t=${String(s.t).padStart(4)} cls=${s.cls} fonts=${s.fonts} ${changed.join(' ')}`);
    prev = s;
  }
  console.log('shifts:', JSON.stringify(shifts));
  await ctx.close();
}
writeFileSync(join(outDir, "r26-early.json"), JSON.stringify(out, null, 2));
await browser.close();
