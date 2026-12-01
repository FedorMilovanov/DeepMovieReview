import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
for (const [label, port] of [['gm02@3e2224b', 4117], ['iris@aaccf74', 4116]]) for (const mode of ['nojs', 'scripts-blocked', 'js']) for (const vw of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 900 }, javaScriptEnabled: mode !== 'nojs' });
  if (mode === 'scripts-blocked') await ctx.route(/\.js(\?|$)/, (r) => r.abort());
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full#truman-article-method`, { waitUntil: 'load' }); await page.waitForTimeout(2500);
  const r = await page.evaluate(() => { const vis = (e) => { const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0; }; const nav = document.querySelector('nav.sectionShell.articleOutline, nav.articleOutline, [class*="articleOutline"]'); const cands = [...document.querySelectorAll('details, nav')].filter((e) => /оглавление|разделы|содержание/i.test((e.querySelector('summary') || e).textContent || '')).map((e) => { const b = e.getBoundingClientRect(); return { tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 50), open: e.tagName === 'DETAILS' ? e.open : null, visible: vis(e), h: Math.round(b.height), y: Math.round(b.top + scrollY), summary: (e.querySelector('summary') || e).textContent.trim().replace(/\s+/g, ' ').slice(0, 60) }; }); const t = document.getElementById('truman-article-method'); return { words: document.body.innerText.split(/\s+/).filter(Boolean).length, oldNav: nav ? { cls: String(nav.className).slice(0, 50), display: getComputedStyle(nav).display, h: Math.round(nav.getBoundingClientRect().height) } : null, cands, targetTop: t ? Math.round(t.getBoundingClientRect().top) : null, scrollY: Math.round(scrollY) }; });
  console.log(label.padEnd(15), mode.padEnd(16), vw, JSON.stringify(r).slice(0, 700));
  await ctx.close();
}
await browser.close();
