import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
for (const [label, port] of [['iris-aaccf74', 4116], ['iris-r1.2', 4112], ['gm02-2c39750', 4111]]) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 800 } }); const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => { const li = document.querySelector('.coverReelTrack > li'); const all = [...li.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^0?\d$/.test((e.textContent || '').trim())); return all.map((e) => { const cs = getComputedStyle(e); const chain = []; let x = e; while (x && x !== li) { chain.push(x.tagName.toLowerCase() + (x.className ? '.' + String(x.className).split(' ')[0] : '') + (x.getAttribute('aria-hidden') ? '[aria-hidden=' + x.getAttribute('aria-hidden') + ']' : '') + (x.getAttribute('role') ? '[role=' + x.getAttribute('role') + ']' : '')); x = x.parentElement; } return { text: e.textContent.trim(), cls: String(e.className), ariaHidden: e.getAttribute('aria-hidden'), role: e.getAttribute('role'), fs: cs.fontSize, color: cs.color, accessibleNameOfCard: li.getAttribute('aria-label') || (li.querySelector('a') || {}).getAttribute('aria-label') || null, cardText: li.innerText.replace(/\s+/g, ' ').trim().slice(0, 60), chain: chain.join(' < ') }; }); });
  console.log(label, JSON.stringify(r, null, 1).slice(0, 1200));
  await ctx.close();
}
await browser.close();
