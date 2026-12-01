// SEXTANT probe: full-page screenshots under forcedColors:'active' (Chromium emulation) for by-eye review. Chromium only.
// usage: node forcedpage.mjs <label:port> <surface=path> [<surface=path> ...]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs');
const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox'] });
const [labelPort, ...surfaces] = process.argv.slice(2); const [label, port] = labelPort.split(':');
const out = '/tmp/acc/forcedpage'; import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
for (const s of surfaces) {
  const [surface, p] = s.split('='); const url = `http://127.0.0.1:${port}${p}`;
  for (const vw of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, forcedColors: 'active', deviceScaleFactor: 1 });
    const page = await ctx.newPage(); await page.goto(url, { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(2500);
    await page.evaluate(() => { const st = document.createElement('style'); st.textContent = 'html{scroll-behavior:auto!important} *{animation:none!important;transition:none!important}'; document.head.appendChild(st); });
    const info = await page.evaluate(() => ({ forced: matchMedia('(forced-colors: active)').matches, bg: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(document.body).color,
      canvases: document.querySelectorAll('canvas').length, imgs: document.querySelectorAll('img').length, h: document.documentElement.scrollHeight }));
    const file = `${out}/${vw}-${label}-${surface}.png`; await page.screenshot({ path: file, fullPage: vw === 390 && info.h < 6000 });
    console.log(`${label.padEnd(14)} ${surface.padEnd(10)} ${vw} forced=${info.forced} body bg=${info.bg} text=${info.text} canvases=${info.canvases} imgs=${info.imgs} h=${info.h} → ${file}`);
    await ctx.close();
  }
}
await browser.close();
