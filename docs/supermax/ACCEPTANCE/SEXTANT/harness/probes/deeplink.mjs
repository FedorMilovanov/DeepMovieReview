import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const route = process.argv[2]; const ports = process.argv.slice(3);
for (const port of ports) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { try { window.__cls += e.value; } catch {} } }).observe({ type: 'layout-shift', buffered: true }); } catch {} });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 100)));
  await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load' }); await page.waitForTimeout(3000);
  const r = await page.evaluate(() => { const id = location.hash.slice(1); const t = id ? document.getElementById(id) : null; const rect = t ? t.getBoundingClientRect() : null; return { cls: +window.__cls.toFixed(4), scrollY: Math.round(scrollY), targetTop: rect ? Math.round(rect.top) : null, hash: location.hash }; });
  console.log(`:${port} ${route} →`, JSON.stringify(r), 'pageerrors', errs.length);
  await ctx.close();
}
await browser.close();
