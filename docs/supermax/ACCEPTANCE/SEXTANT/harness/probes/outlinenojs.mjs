import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
// modes: nojs (javaScriptEnabled:false), scripts-blocked (JS on, .js requests aborted — scripts/reader-regression.mjs contract), js
for (const [label, port] of [['iris-r1.2', 4112], ['gm02@2c39750', 4111], ['gm02@615b6d6', 4115], ['iris+patch(4114)', 4114]]) for (const mode of ['nojs', 'scripts-blocked', 'js']) for (const vw of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 900 }, javaScriptEnabled: mode !== 'nojs' });
  if (mode === 'scripts-blocked') await ctx.route('**/*', (r) => r.request().resourceType() === 'script' ? r.abort() : r.continue());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 80)));
  await page.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full#truman-article-method`, { waitUntil: 'load' }); await page.waitForTimeout(2500);
  const r = await page.evaluate(() => { const o = document.querySelector('nav.sectionShell.articleOutline'); const t = document.getElementById('truman-article-method'); const trig = document.querySelector('.readingOutlineTrigger'); return { outlineDisplay: o ? getComputedStyle(o).display : 'absent', outlineH: o ? Math.round(o.getBoundingClientRect().height) : null, outlineLabel: o ? (o.getAttribute('aria-label') || '') : '', triggerVisible: trig ? trig.checkVisibility() : false, targetTop: t ? Math.round(t.getBoundingClientRect().top) : null, scrollY: Math.round(scrollY), words: (document.querySelector('main')?.innerText || '').split(/\s+/).filter(Boolean).length }; });
  console.log(`${label.padEnd(17)} ${mode.padEnd(16)} ${vw} → ${JSON.stringify(r)} errs=${errs.length}`);
  await ctx.close();
}
await browser.close();
