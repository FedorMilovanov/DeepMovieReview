import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const fn = () => { const plate = document.querySelector('.filmEntryPlate'); const k = plate.querySelector('.filmEntryPlateKicker'); const q = plate.querySelector('.filmEntryPlateQuestion'); const m = plate.querySelector('.filmEntryPlateMeta'); const R = (e) => e.getBoundingClientRect(); const p = R(plate), kr = R(k); const vis = Math.max(0, Math.min(kr.bottom, p.bottom) - Math.max(kr.top, p.top)); const cs = getComputedStyle(k); return { plate: [Math.round(p.top + scrollY), Math.round(p.height)], kicker: [Math.round(kr.top + scrollY), Math.round(kr.height), Math.round(kr.width)], visibleH: Math.round(vis), clippedAbove: Math.round(p.top - kr.top), kickerDisplay: cs.display, visibility: cs.visibility, opacity: cs.opacity, checkVisibility: k.checkVisibility({ visibilityProperty: true, opacityProperty: true }), questionTop: Math.round(R(q).top + scrollY), metaBottom: Math.round(R(m).bottom + scrollY), copyPos: getComputedStyle(plate.querySelector('.filmEntryPlateCopy')).position }; };
fs.mkdirSync('/tmp/acc/kickerclip', { recursive: true });
for (const vw of [390, 768, 1440]) for (const [label, port] of [['3dbef7d', 4112], ['aaccf74', 4116], ['gm02-f81f24a', 4113]]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 900 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:' + port + '/films/the-truman-show', { waitUntil: 'load' }); const pl = page.locator('.filmEntryPlate').first(); await pl.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
  const r = await page.evaluate(fn); console.log(vw, label.padEnd(13), JSON.stringify(r));
  if (vw !== 1440 || label === 'aaccf74') { const bb = await pl.boundingBox(); await page.screenshot({ path: `/tmp/acc/kickerclip/${vw}-${label}.png`, clip: { x: Math.max(0, bb.x), y: Math.max(0, bb.y - 4), width: Math.min(vw, bb.width), height: Math.min(bb.height + 8, 300) } }); }
  await ctx.close();
}
await browser.close();
