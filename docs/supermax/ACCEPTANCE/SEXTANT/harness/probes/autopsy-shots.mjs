import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const out='/tmp/acc/autopsy'; fs.mkdirSync(out,{recursive:true});
for (const vw of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 900 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4116/labs/scene-autopsy', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  const art = page.locator('.rJpx-q_sceneArt').first(); await art.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  const bb = await art.boundingBox(); console.log(vw, 'sceneArt box', JSON.stringify(bb));
  await page.screenshot({ path: `${out}/sceneArt-${vw}.png`, clip: { x: Math.max(0, bb.x), y: Math.max(0, bb.y), width: Math.min(vw - bb.x, bb.width), height: bb.height } });
  const anchors = await page.evaluate(() => [...document.querySelectorAll('.rJpx-q_anchor')].map((e) => { const b = e.getBoundingClientRect(); return { t: e.textContent.trim(), x: b.left, y: b.top, w: b.width, h: b.height }; }));
  console.log(vw, 'anchors', JSON.stringify(anchors));
  const xs = anchors.map(a => a.x), ys = anchors.map(a => a.y); const x0 = Math.max(0, Math.min(...xs) - 40), y0 = Math.max(0, Math.min(...ys) - 40); const x1 = Math.min(vw, Math.max(...anchors.map(a=>a.x+a.w)) + 40), y1 = Math.max(...anchors.map(a=>a.y+a.h)) + 40;
  await page.screenshot({ path: `${out}/anchors-${vw}.png`, clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } });
  const bg = await page.evaluate(() => [...document.querySelectorAll('.rJpx-q_anchor')].map((e) => { const cs = getComputedStyle(e); const parent = e.parentElement; return { t: e.textContent.trim(), anchorBg: cs.backgroundColor, parentBg: getComputedStyle(parent).backgroundColor, parentCls: String(parent.className).slice(0, 40), artBg: getComputedStyle(document.querySelector('.rJpx-q_sceneArt')).backgroundImage.slice(0, 80), artChildren: document.querySelector('.rJpx-q_sceneArt').children.length, artHtml: document.querySelector('.rJpx-q_sceneArt').innerHTML.replace(/\s+/g, ' ').slice(0, 300) }; }));
  console.log(vw, 'anchor context', JSON.stringify(bg));
  await ctx.close();
}
await browser.close();
