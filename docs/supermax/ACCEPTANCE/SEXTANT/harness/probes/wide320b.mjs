import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
for (const [label, port] of [['iris-r1@a47aaaa', 4110], ['gm02@2c39750', 4111], ['iris-r1.2@3dbef7d', 4112], ['gm02@f81f24a', 4113]]) for (const spaced of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.waitForTimeout(1000);
  if (spaced) { await page.addStyleTag({ content: `*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}` }); await page.waitForTimeout(400); }
  const info = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('body *')) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && r.right > 321) {
      let p = el.parentElement, clip = null, scrollable = false; while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') { scrollable = true; break; } if (o !== 'visible' && !clip) clip = `${p.tagName.toLowerCase()}.${String(p.className).split(' ')[0]}:${o}`; p = p.parentElement; }
      if (scrollable) continue;
      out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} right=${Math.round(r.right)} «${(el.innerText||'').replace(/\s+/g,' ').slice(0,24)}» clippedBy=${clip}`);
    } }
    return { n: out.length, first: out.slice(0, 4) };
  });
  console.log(label.padEnd(20), spaced ? 'text-spacing' : 'plain      ', JSON.stringify(info).slice(0, 420));
  await ctx.close();
}
await browser.close();
