import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const PORT = process.env.PORT || '3717';
const URL = `http://127.0.0.1:${PORT}/films/the-truman-show/article?spoilers=major#truman-article-bonds`;

const SELECTORS = ['.siteHeader', '#reading-outline-slot', '.articleHeader', '.breadcrumbs', '.sectionIndex',
  '.articleTitle', '.articleSpoilerBar', '.articleStandfirst', '.articleByline', 'article.articleShell nav.articleOutline',
  '#truman-article-bonds'];

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = [];
for (const width of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await ctx.addInitScript(() => {
    window.__mut = [];
    new MutationObserver((list) => {
      for (const m of list) {
        for (const n of m.removedNodes) if (n.nodeType === 1) window.__mut.push({ k: 'removed', t: Math.round(performance.now()), tag: n.tagName, cls: String(n.className).slice(0, 60), parent: n.parentElement ? '' : (m.target.tagName + '.' + String(m.target.className).slice(0, 40)) });
        for (const n of m.addedNodes) if (n.nodeType === 1) window.__mut.push({ k: 'added', t: Math.round(performance.now()), tag: n.tagName, cls: String(n.className).slice(0, 60), parent: m.target.tagName + '.' + String(m.target.className).slice(0, 40) });
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
    window.__fonts = [];
    document.fonts.ready.then(() => window.__fonts.push({ ready: Math.round(performance.now()) }));
  });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'load', timeout: 45000 });
  const samples = [];
  for (const at of [0, 150, 300, 600, 1200, 2600]) {
    if (at) await p.waitForTimeout(at - (samples.length ? [0, 150, 300, 600, 1200, 2600][samples.length - 1] : 0));
    const s = await p.evaluate((sels) => {
      const geo = {};
      for (const sel of sels) {
        const el = document.querySelector(sel);
        if (!el) { geo[sel] = null; continue; }
        const r = el.getBoundingClientRect();
        geo[sel] = { h: Math.round(r.height), abs: Math.round(r.top + window.scrollY) };
      }
      const t = document.getElementById('truman-article-bonds');
      return {
        t: Math.round(performance.now()), scrollY: Math.round(window.scrollY), geo,
        targetTop: t ? Math.round(t.getBoundingClientRect().top) : null,
        fontsStatus: document.fonts.status,
        oswald: document.fonts.check('16px "Oswald Variable"'), inter: document.fonts.check('16px "Inter Variable"'),
        titleFont: getComputedStyle(document.querySelector('.articleTitle')).fontFamily.split(',')[0],
      };
    }, SELECTORS);
    samples.push(s);
  }
  const mut = await p.evaluate(() => window.__mut.filter((m) => /NAV|DIV|SECTION|DETAILS|BUTTON/.test(m.tag)).slice(0, 25));
  const fonts = await p.evaluate(() => window.__fonts);
  out.push({ width, samples, mut, fonts });
  console.log(`\n===== ${width} =====`);
  for (const s of samples) {
    const g = s.geo;
    console.log(`t=${String(s.t).padStart(4)} scrollY=${String(s.scrollY).padStart(5)} targetTop=${String(s.targetTop).padStart(6)} fonts=${s.fontsStatus} osw=${s.oswald} | hdr=${g['.siteHeader']?.h} slot=${g['#reading-outline-slot']?.h} title=${g['.articleTitle']?.h} bar=${g['.articleSpoilerBar']?.h} stand=${g['.articleStandfirst']?.h} byline=${g['.articleByline']?.h} outlineNav=${g['article.articleShell nav.articleOutline']?.h ?? 'gone'} targetAbs=${g['#truman-article-bonds']?.abs}`);
  }
  console.log('mutations:', JSON.stringify(mut.slice(0, 12)));
  console.log('fonts.ready:', JSON.stringify(fonts));
  await ctx.close();
}
writeFileSync(join(outDir, "r26-attribution.json"), JSON.stringify(out, null, 2));
await browser.close();
