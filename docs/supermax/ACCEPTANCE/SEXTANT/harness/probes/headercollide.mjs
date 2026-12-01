import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
for (const vw of [375, 390]) for (const [label, port] of [['iris-r1.2', 4112], ['iris-r1.2+ABCD', 4114], ['gm02-615b6d6', 4115]]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 800 }, deviceScaleFactor: 3 }); const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/films/the-truman-show?spoilers=full`, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => { const b = (s) => { const e = document.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return { l: +x.left.toFixed(1), r: +x.right.toFixed(1), w: +x.width.toFixed(1), t: +x.top.toFixed(1), b: +x.bottom.toFixed(1), text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30), z: getComputedStyle(e).zIndex, pos: getComputedStyle(e).position }; }; const o = b('.readingOutlineTrigger'), m = b('.menuButton'); const hit = o && m ? document.elementFromPoint(Math.min(o.r, m.r) - 2, (o.t + o.b) / 2) : null; return { brand: b('.brand'), outline: o, menu: m, overlap: o && m ? +(m.l - o.r).toFixed(1) : null, topElementAtOverlap: hit ? (hit.className || hit.tagName).toString().slice(0, 40) : null, scrollW: document.documentElement.scrollWidth }; });
  console.log(`${vw} ${label.padEnd(16)}`, JSON.stringify(r));
  await page.screenshot({ path: `/tmp/acc/sign4/header-${vw}-${label.replace(/[^a-z0-9.+-]/gi, '')}.png`, clip: { x: 0, y: 0, width: vw, height: 64 } });
  await ctx.close();
}
await browser.close();
