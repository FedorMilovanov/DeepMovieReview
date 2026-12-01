import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const [route, ...ports] = process.argv.slice(2);
for (const port of ports) for (const rm of ['reduce', 'no-preference']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: rm });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load' });
  for (const t of [600, 2100]) { await page.waitForTimeout(t === 600 ? 600 : 1500); const r = await page.evaluate(() => { const all = document.getAnimations({ subtree: true }); const op = all.filter((a) => a.effect && a.effect.target && String(a.effect.target.className).includes('_optics')); return { total: all.length, optics: op.length, opticsRunning: op.filter((a) => a.playState === 'running').length, opticsDur: op.map((a) => a.effect.getTiming().duration), opticsIter: op.map((a) => a.effect.getTiming().iterations), opticsCurrent: op.map((a) => Math.round(a.currentTime)) }; }); console.log(`:${port} ${rm.padEnd(14)} t+${t}ms`, JSON.stringify(r)); }
  await ctx.close();
}
await browser.close();
