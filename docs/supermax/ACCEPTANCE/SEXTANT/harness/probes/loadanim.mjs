// SEXTANT probe: which WAAPI animations are still "running" at load+fonts+300ms under prefers-reduced-motion? Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node loadanim.mjs label:port [label:port …]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir = process.env.PW_DIR || '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const describe = () => document.getAnimations().filter((a) => a.playState === 'running').map((a) => { const e = a.effect; const t = e && e.target; const timing = e && e.getTiming ? e.getTiming() : {}; const prop = a.transitionProperty || a.animationName || ''; return { ctor: a.constructor.name, target: t ? (t.tagName.toLowerCase() + '.' + String(t.className && t.className.baseVal !== undefined ? t.className.baseVal : t.className).slice(0, 50)) : '?', prop: String(prop).slice(0, 60), duration: timing.duration, iterations: timing.iterations, currentTime: Math.round(a.currentTime || 0) }; });
for (const [label, port] of process.argv.slice(2).map((a) => a.split(':'))) for (const vw of [390, 1440]) for (const rep of [1, 2, 3, 4]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full`, { waitUntil: 'load', timeout: 60000 });
  const loadMs = Date.now() - t0;
  await page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true)).catch(() => {});
  await page.waitForTimeout(300);
  const atLoad = await page.evaluate(describe);
  await page.waitForTimeout(1500);
  const later = await page.evaluate(describe);
  console.log(`${label.padEnd(15)} ${vw} rep${rep} load=${loadMs}ms runningAtLoad=${atLoad.length} ${JSON.stringify(atLoad)} | +1500ms=${later.length} ${JSON.stringify(later)}`);
  await ctx.close();
}
await browser.close();
