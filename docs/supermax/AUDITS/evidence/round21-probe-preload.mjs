import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const URL = 'http://127.0.0.1:3313/films/the-truman-show/study/kitchen?spoilers=MAJOR';

// Warm-up: which font files does this surface actually fetch?
const warm = await browser.newPage({ viewport: { width: 390, height: 900 } });
const fonts = new Set();
warm.on('response', r => { if (/\.woff2?(\?|$)/.test(r.url())) fonts.add(r.url()); });
await warm.goto(URL, { waitUntil: 'load' }); await warm.waitForTimeout(3000);
await warm.close();
const fontUrls = [...fonts];
console.log('FONT FILES FETCHED:', fontUrls.length);
fontUrls.forEach(u => console.log('  ' + u.replace('http://127.0.0.1:3313', '')));

const links = fontUrls.map(u => `<link rel="preload" href="${u}" as="font" type="font/woff2" crossorigin="anonymous">`).join('');
const init = () => { window.__s = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) { if (!e.hadRecentInput) window.__s.push({ v: +e.value.toFixed(4), t: Math.round(e.startTime), n: (e.sources || []).slice(0, 3).map(s => s.node ? (s.node.tagName || '') + (typeof s.node.className === 'string' && s.node.className ? '.' + s.node.className.split(' ')[0] : '') : '?') }); } }).observe({ type: 'layout-shift', buffered: true }); } catch {} };

const rows = [];
for (const width of [390, 1440]) {
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(init);
    const page = await ctx.newPage();
    await page.route('**/study/kitchen*', async route => {
      const res = await route.fetch();
      let html = await res.text();
      html = html.replace('<head>', '<head>' + links);
      await route.fulfill({ response: res, body: html, headers: { ...res.headers(), 'content-type': 'text/html; charset=utf-8' } });
    });
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(3000);
    const r = await page.evaluate(() => {
      const lede = document.querySelector('.studyStandfirst'), h1 = document.querySelector('#study-title');
      return { cls: +(window.__s || []).reduce((s, x) => s + x.v, 0).toFixed(4), shifts: window.__s.length,
        top: (window.__s || []).sort((a, b) => b.v - a.v).slice(0, 1),
        ledeH: lede ? +lede.getBoundingClientRect().height.toFixed(2) : null,
        h1H: h1 ? +h1.getBoundingClientRect().height.toFixed(2) : null,
        interUsed: document.fonts.check('16px "Inter Variable"'), oswaldUsed: document.fonts.check('16px "Oswald Variable"'),
        words: ((document.querySelector('main') || document.body).innerText.match(/[A-Za-zА-Яа-яЁё0-9]+/g) || []).length };
    });
    rows.push({ variant: 'preload', width, ...r });
    console.log(`${width} preload#${i + 1} cls=${r.cls} shifts=${r.shifts} lede=${r.ledeH} h1=${r.h1H} inter=${r.interUsed} oswald=${r.oswaldUsed} words=${r.words}`);
    await ctx.close();
  }
}
writeFileSync(join(outDir, "r21-preload.json"), JSON.stringify({ fontUrls, rows }, null, 2));
await browser.close();
