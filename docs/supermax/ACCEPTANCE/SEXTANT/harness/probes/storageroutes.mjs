// Real-user storage routes for DIVE (localStorage) and Session (sessionStorage): act → storage → reload → home → back. Chromium-only, read-only for the app; keys are removed at the end.
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const base = process.argv[2]; const label = process.argv[3];
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const rows = []; const log = (step, note) => console.log(step.padEnd(30), note);
const dump = (page) => page.evaluate(() => { const d = (s) => Object.fromEntries(Object.keys(s).map((k) => [k, s.getItem(k).slice(0, 160)])); return { ls: d(localStorage), ss: d(sessionStorage), url: location.pathname + location.search, navType: (performance.getEntriesByType('navigation')[0] || {}).type, words: (document.querySelector('main')?.innerText || '').split(/\s+/).filter(Boolean).length, pressed: [...document.querySelectorAll('button[aria-pressed=true]')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40)).slice(0, 6), h1: document.querySelector('h1')?.innerText }; });
const snap = async (page, step, note = '') => { const d = await dump(page); rows.push({ step, note, ...d }); log(step, `url=${d.url} nav=${d.navType} words=${d.words} ls={${Object.keys(d.ls).join(',')}} ss={${Object.keys(d.ss).join(',')}} pressed=${JSON.stringify(d.pressed)} ${note}`); return d; };
// ---------- DIVE ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
  await page.goto(`${base}/films/the-truman-show/dive?spoilers=full`, { waitUntil: 'load' }); await page.waitForTimeout(1200); await snap(page, 'D1 dive FULL (empty storage)');
  let d;
  const save = page.locator('button:visible', { hasText: /Зафиксировать исследование/ }); if (await save.count()) { await save.first().scrollIntoViewIfNeeded(); await save.first().click(); await page.waitForTimeout(900); d = await snap(page, 'D2 «Зафиксировать исследование»'); console.log('   ls after D2:', JSON.stringify(d.ls).slice(0, 240)); } else log('D2', 'save button not found');
  const evid = page.locator('button:visible', { hasText: 'Прожектор' }).first(); if (await evid.count()) { await evid.scrollIntoViewIfNeeded(); await evid.click(); await page.waitForTimeout(600); const dlg = await page.evaluate(() => { const d = document.querySelector('[role=dialog], dialog[open]'); return d ? { text: d.innerText.replace(/\s+/g, ' ').slice(0, 160), buttons: [...d.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40)).slice(0, 8) } : null; }); log('D3 evidence dialog', JSON.stringify(dlg)); if (dlg && dlg.buttons.length) { const act = dlg.buttons.find((b) => /зафикс|добавить|выбрать|отмет|сохран|взять|использовать/i.test(b)); if (act) { await page.locator('[role=dialog] button, dialog[open] button').filter({ hasText: act }).first().click(); await page.waitForTimeout(600); } } d = await snap(page, 'D3 evidence clicked (+dialog action)'); console.log('   ls after D3:', JSON.stringify(d.ls).slice(0, 240)); await page.keyboard.press('Escape').catch(() => {}); } else log('D3', 'no visible evidence button');
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200); await snap(page, 'D4 reload', 'state restored from localStorage?');
  await page.goto(`${base}/`, { waitUntil: 'load' }); await page.waitForTimeout(600); await snap(page, 'D5 home');
  await page.goBack({ waitUntil: 'load' }); await page.waitForTimeout(1200); await snap(page, 'D6 BACK → dive', 'state restored?');
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('dmr:')).forEach((k) => localStorage.removeItem(k)));
  await ctx.close();
}
// ---------- SESSION ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
  await page.goto(`${base}/films/the-truman-show/session/truman-session-02?spoilers=full`, { waitUntil: 'load' }); await page.waitForTimeout(1200);
  const btns = await page.evaluate(() => [...document.querySelectorAll('main button')].filter((b) => b.checkVisibility()).map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 50)));
  log('S0 buttons', JSON.stringify(btns).slice(0, 300));
  await snap(page, 'S1 session-02 FULL (empty)');
  const zoneRe = /Инструменты в руках/;
  const zoneState = () => page.evaluate((re) => { const b = [...document.querySelectorAll('main button')].find((x) => x.checkVisibility() && new RegExp(re).test(x.innerText || '')); if (!b) return null; const raw = Object.keys(sessionStorage).map((k) => sessionStorage.getItem(k)).join(''); return { text: b.innerText.replace(/\s+/g, ' ').trim().slice(0, 50), pressed: b.getAttribute('aria-pressed'), cls: String(b.className).slice(0, 60), disabled: b.disabled, ssRaw: raw.slice(0, 220) }; }, zoneRe.source);
  const target = page.locator('main button:visible', { hasText: zoneRe }).first();
  if (await target.count()) { await target.scrollIntoViewIfNeeded(); const before = await zoneState(); await target.click(); await page.waitForTimeout(600); const after = await zoneState(); const d = await snap(page, 'S2 zone «1 Инструменты в руках» clicked', `pressed ${before && before.pressed}→${after && after.pressed}`); console.log('   zone before:', JSON.stringify(before)); console.log('   zone after :', JSON.stringify(after)); if (!Object.keys(d.ss).length) log('S2', 'no sessionStorage write after this click'); }
  else log('S2', 'no zone button');
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200); await snap(page, 'S3 reload'); console.log('   zone after reload:', JSON.stringify(await zoneState()));
  await page.goto(`${base}/`, { waitUntil: 'load' }); await page.waitForTimeout(600); await snap(page, 'S4 home');
  await page.goBack({ waitUntil: 'load' }); await page.waitForTimeout(1200); await snap(page, 'S5 BACK → session'); console.log('   zone after back:', JSON.stringify(await zoneState()));
  await page.evaluate(() => sessionStorage.clear());
  await ctx.close();
}
(await import('node:fs')).writeFileSync(process.env.STORAGE_OUT || `/tmp/acc/storage-${label}.json`, JSON.stringify(rows, null, 1));
await browser.close();
