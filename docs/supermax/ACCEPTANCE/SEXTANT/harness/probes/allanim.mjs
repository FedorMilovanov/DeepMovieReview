import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const [route, ...ports] = process.argv.slice(2);
for (const port of ports) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load' });
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(i === 0 ? 600 : 1500); const r = await page.evaluate(() => document.getAnimations({ subtree: true }).map((a) => { const e = a.effect; const t = e && e.target; const tm = e.getTiming(); return `${a.constructor.name} ${a.animationName || ''} target=${t ? t.tagName.toLowerCase() + '.' + String(t.className).split(' ')[0] : '?'} dur=${tm.duration} iter=${tm.iterations} play=${a.playState} cur=${Math.round(a.currentTime || 0)}`; })); console.log(`:${port} reduce t+${600 + i * 1500}ms n=${r.length}`); for (const x of r) console.log('   ', x.slice(0, 170)); }
  await ctx.close();
}
await browser.close();
