import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const require = createRequire('/home/user/DeepMovieReview/package.json'); const sharp = require('sharp');
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const out = '/tmp/acc/sign4'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const builds = [['gm02-2c39750', 4111], ['iris-r1.2', 4112], ['iris-r1.2+ABCD', 4114]];
for (const vw of [390, 360]) {
  const files = [];
  for (const [label, port] of builds) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: 844 } }); const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    await page.evaluate(() => document.querySelector('.coverReel').scrollIntoView({ block: 'start' }));
    await page.waitForFunction(() => [...document.querySelectorAll('.coverReelTrack img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(600);
    const top = await page.evaluate(() => Math.round(document.querySelector('.coverReel').getBoundingClientRect().top + scrollY)); const h = await page.evaluate(() => Math.round(document.querySelector('.coverReel').getBoundingClientRect().height));
    const f = path.join(out, `reel-${vw}-${label.replace(/[^a-z0-9.+-]/gi, '')}.png`); await page.screenshot({ path: f, fullPage: true, clip: { x: 0, y: Math.max(0, top - 12), width: vw, height: h + 36 } }); files.push(f); await ctx.close();
  }
  const scale = 2, gap = 14; const metas = await Promise.all(files.map((f) => sharp(f).metadata())); const H = Math.max(...metas.map((m) => m.height)) * scale; const W = metas.reduce((a, m) => a + m.width * scale, 0) + gap * (files.length - 1);
  const comps = []; let x = 0; for (let i = 0; i < files.length; i++) { comps.push({ input: await sharp(files[i]).resize({ width: metas[i].width * scale }).png().toBuffer(), left: x, top: 0 }); x += metas[i].width * scale + gap; }
  await sharp({ create: { width: W, height: H, channels: 3, background: '#ff00ff' } }).composite(comps).png().toFile(path.join(out, `reel-trio-${vw}.png`));
}
await browser.close(); console.log('ok');
