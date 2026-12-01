import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const require = createRequire('/home/user/DeepMovieReview/package.json'); const sharp = require('sharp');
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const out = '/tmp/acc/plate'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const builds = [['before-3dbef7d', 4112], ['after-aaccf74', 4116]];
for (const vw of [390, 1440]) {
  const files = []; const facts = [];
  for (const [label, port] of builds) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${port}/films/the-truman-show`, { waitUntil: 'load' }); await page.waitForFunction(() => [...document.querySelectorAll('.filmEntryPlate img')].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(500);
    const plate = page.locator('.filmEntryPlate').first(); await plate.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
    const info = await plate.evaluate((e) => { const b = (x) => x ? { y: Math.round(x.getBoundingClientRect().top + scrollY), h: Math.round(x.getBoundingClientRect().height), w: Math.round(x.getBoundingClientRect().width) } : null; const q = e.querySelector('.filmEntryPlateQuestion'); const m = e.querySelector('.filmEntryPlateMeta'); const k = e.querySelector('.filmEntryPlateKicker'); const cs = (x) => x ? { fs: getComputedStyle(x).fontSize, fw: getComputedStyle(x).fontWeight, color: getComputedStyle(x).color, lines: Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight)) } : null; return { plate: b(e), question: { ...cs(q), ...b(q), text: q ? q.textContent.trim().slice(0, 60) : null }, meta: { ...cs(m), ...b(m), text: m ? m.textContent.trim().slice(0, 60) : null }, kicker: { ...cs(k), text: k ? k.textContent.trim().slice(0, 40) : null }, firstScreenBottom: innerHeight }; });
    facts.push({ label, ...info });
    const bb = await plate.boundingBox(); const f = path.join(out, `plate-${vw}-${label}.png`); await page.screenshot({ path: f, clip: { x: Math.max(0, bb.x - 8), y: Math.max(0, bb.y - 8), width: Math.min(vw, bb.width + 16), height: bb.height + 16 } }); files.push(f); await ctx.close();
  }
  const metas = await Promise.all(files.map((f) => sharp(f).metadata())); const gap = 16; const H = Math.max(...metas.map((m) => m.height)); const W = metas.reduce((a, m) => a + m.width, 0) + gap;
  await sharp({ create: { width: W, height: H, channels: 3, background: '#ff00ff' } }).composite([{ input: files[0], left: 0, top: 0 }, { input: files[1], left: metas[0].width + gap, top: 0 }]).png().toFile(path.join(out, `plate-pair-${vw}.png`));
  for (const f of facts) console.log(`${vw} ${f.label.padEnd(15)} plate ${f.plate.w}x${f.plate.h}@y${f.plate.y} (viewport h ${f.firstScreenBottom}) | kicker ${f.kicker && f.kicker.text} ${f.kicker && f.kicker.fs} | question ${f.question && f.question.fs}/${f.question && f.question.fw} ${f.question && f.question.w}x${f.question && f.question.h} lines≈${f.question && f.question.lines} | meta ${f.meta && f.meta.fs} ${f.meta && f.meta.w}x${f.meta && f.meta.h}`);
}
await browser.close();
