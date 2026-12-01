// SEXTANT probe: the film entry plate under forced-colors (Windows HC emulation) — computed system colours + crop. Chromium only.
// usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node forcedplate.mjs label:port [label:port …]
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
fs.mkdirSync('/tmp/acc/forcedplate', { recursive: true });
const fn = () => { const plate = document.querySelector('.filmEntryPlate'); if (!plate) return null; const cs = (e) => { const s = getComputedStyle(e); return { color: s.color, bg: s.backgroundColor, bgImage: s.backgroundImage === 'none' ? 'none' : 'yes', opacity: s.opacity, display: s.display, visibility: s.visibility }; }; const q = (sel) => plate.querySelector(sel); const img = plate.querySelector('img'); return { forced: matchMedia('(forced-colors: active)').matches, plate: cs(plate), plateRect: (({ top, height, width }) => ({ top: Math.round(top + scrollY), h: Math.round(height), w: Math.round(width) }))(plate.getBoundingClientRect()), kicker: q('.filmEntryPlateKicker') ? cs(q('.filmEntryPlateKicker')) : null, question: q('.filmEntryPlateQuestion') ? cs(q('.filmEntryPlateQuestion')) : null, meta: q('.filmEntryPlateMeta') ? cs(q('.filmEntryPlateMeta')) : null, img: img ? { ...cs(img), natural: img.naturalWidth + 'x' + img.naturalHeight, objectFit: getComputedStyle(img).objectFit, rect: (({ width, height }) => Math.round(width) + 'x' + Math.round(height))(img.getBoundingClientRect()) } : null, copy: q('.filmEntryPlateCopy') ? cs(q('.filmEntryPlateCopy')) : null }; };
for (const [label, port] of process.argv.slice(2).map((a) => a.split(':'))) for (const vw of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, forcedColors: 'active', deviceScaleFactor: 2 });
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: 'load', timeout: 60000 });
  const pl = page.locator('.filmEntryPlate').first(); await pl.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
  const r = await page.evaluate(fn); const bb = await pl.boundingBox();
  await page.screenshot({ path: `/tmp/acc/forcedplate/${vw}-${label}.png`, clip: { x: Math.max(0, bb.x), y: Math.max(0, bb.y - 4), width: Math.min(vw - Math.max(0, bb.x), bb.width), height: Math.min((vw === 390 ? 844 : 900) - Math.max(0, bb.y - 4), bb.height + 8) } });
  console.log(`${label.padEnd(15)} ${vw} ${JSON.stringify(r)}`);
  await ctx.close();
}
await browser.close();
