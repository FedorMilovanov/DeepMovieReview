// SEXTANT probe: does the SceneStudy reading fallback open natively (no JS / scripts blocked)? Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node studytoggle.mjs label:port [label:port …]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const list = () => [...document.querySelectorAll('details')].map((d) => ({ open: d.open, shutter: d.classList.contains('studyShutter'), summary: (d.querySelector('summary') ? d.querySelector('summary').textContent : '').trim().replace(/\s+/g, ' ').slice(0, 60), articles: d.querySelectorAll('article').length, h: Math.round(d.getBoundingClientRect().height) }));
const words = () => document.body.innerText.split(/\s+/).filter(Boolean).length;
for (const [label, port] of process.argv.slice(2).map((a) => a.split(':'))) for (const vw of [390, 1440]) for (const mode of ['nojs', 'scripts-blocked']) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, javaScriptEnabled: mode !== 'nojs' });
  if (mode === 'scripts-blocked') await ctx.route(/\.js(\?|$)/, (r) => r.abort());
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}/films/the-truman-show/study/kitchen?spoilers=full`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2000);
  const before = { details: await page.evaluate(list), words: await page.evaluate(words) };
  // click every closed, non-shutter <details> summary (native toggle, no page JS needed)
  const n = await page.locator('details:not(.studyShutter):not([open]) > summary').count();
  for (let i = 0; i < n; i++) await page.locator('details:not(.studyShutter):not([open]) > summary').first().click({ force: true }).catch((e) => console.log('click err', e.message.slice(0, 80)));
  await page.waitForTimeout(400);
  const after = { details: await page.evaluate(list), words: await page.evaluate(words) };
  console.log(`${label.padEnd(15)} ${mode.padEnd(16)} ${vw} words ${before.words} → ${after.words} (Δ${after.words - before.words}); details before: ${JSON.stringify(before.details)}; after: ${JSON.stringify(after.details)}`);
  await ctx.close();
}
await browser.close();
