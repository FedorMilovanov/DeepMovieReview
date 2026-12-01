import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
for (const [label, port] of [['e81@20f7c51', 4108], ['main@4fc661b', 4106]]) for (const vp of [{ n: 'd', width: 1440, height: 900 }, { n: 'm', width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.waitForTimeout(1000);
  const info = await page.evaluate(() => {
    const k = document.querySelector('.coverReelKicker'); const cs = getComputedStyle(k); const r = k.getBoundingClientRect();
    const rules = [];
    for (const ss of document.styleSheets) { let list; try { list = ss.cssRules; } catch { continue; } const walk = (rs) => { for (const q of rs) { if (q.cssRules && !q.selectorText) { walk(q.cssRules); continue; } if (q.selectorText && (q.style.fontSize || q.style.font)) { try { if (k.matches(q.selectorText)) rules.push(`${q.selectorText} → ${q.style.font || 'font-size:' + q.style.fontSize}`); } catch {} } } }; walk(list); }
    const heads = [...document.querySelectorAll('h1,h2,h3')].slice(0, 6).map((h) => `${h.tagName}.${String(h.className).split(' ')[0]}:${getComputedStyle(h).fontSize}`);
    return { tag: k.tagName, fs: cs.fontSize, ls: cs.letterSpacing, fw: cs.fontWeight, tt: cs.textTransform, w: Math.round(r.width), h: Math.round(r.height), rules, heads };
  });
  console.log(`${label.padEnd(18)} ${vp.n}  kicker=${info.tag} fs=${info.fs} ls=${info.ls} fw=${info.fw} tt=${info.tt} box=${info.w}x${info.h}`);
  for (const r of info.rules) console.log('     rule:', r.slice(0, 150));
  console.log('     headings:', info.heads.join(' | '));
  await ctx.close();
}
await browser.close();
