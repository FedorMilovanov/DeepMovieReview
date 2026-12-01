// Visual sign for IRIS §3.5.1: "Caustics" in context, catalog states, home pair. Chromium-only, read-only for the app.
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const pwDir='/tmp/arena-browser/node_modules'; const imp=async(r)=>import(pathToFileURL(path.join(pwDir,r)).href);
const { chromium } = await imp('playwright/index.mjs'); const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const out = process.env.SIGN_OUT || '/tmp/acc/sign'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const builds = [['iris-r1.2', 4112], ['gm02-2c39750', 4111]];
const routes = ['/films', '/dive', '/methodology', '/films/the-truman-show'];
const summary = [];
for (const [label, port] of builds) for (const vw of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw === 390 ? 844 : 900 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' }).catch(() => {});
  for (const route of routes) {
    await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load' }); await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' }); await page.waitForTimeout(1200);
    const items = await page.evaluate(() => {
      const want = /Caustics|Опубликовано|В разработке|Открыть разбор/i; const res = []; const seen = new Set();
      for (const el of document.querySelectorAll('body *')) {
        if (['SCRIPT','STYLE','NOSCRIPT'].includes(el.tagName)) continue;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ');
        const attr = ['aria-label','title','alt','placeholder'].map((a) => el.getAttribute(a) || '').join(' ');
        const m = own.match(want) || attr.match(want); if (!m) continue;
        const key = m[0].toLowerCase() + '@' + el.tagName + (el.className ? '.' + String(el.className).split(' ')[0] : ''); if (seen.has(key)) continue; seen.add(key);
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        res.push({ text: (own || attr).replace(/\s+/g, ' ').trim().slice(0, 90), viaAttr: !own, tag: el.tagName.toLowerCase(), cls: String(el.className).split(' ')[0] || '', fs: cs.fontSize, fw: cs.fontWeight, ff: cs.fontFamily.split(',')[0].replace(/["']/g, ''), w: Math.round(r.width), h: Math.round(r.height), overflowX: el.scrollWidth > el.clientWidth + 1, lines: Math.round(parseFloat(cs.lineHeight || cs.fontSize * 1.3) ? r.height / parseFloat(cs.lineHeight) : 0), inFooter: !!el.closest('footer'), inHeader: !!el.closest('header, nav.siteNav') });
      }
      return res.slice(0, 14);
    });
    const dir = path.join(out, label, route.replace(/\//g, '_') || '_home', String(vw)); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < items.length; i++) { const it = items[i];
      const h = await page.evaluateHandle(({ t, viaAttr, tag }) => { const want = /Caustics|Опубликовано|В разработке|Открыть разбор/i; const els = [...document.querySelectorAll('body *')].filter((el) => !['SCRIPT','STYLE','NOSCRIPT'].includes(el.tagName) && ([...el.childNodes].some((n) => n.nodeType === 3 && want.test(n.textContent)) || ['aria-label','title','alt','placeholder'].some((a) => want.test(el.getAttribute(a) || '')))); return els.find((el) => (([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ') || ['aria-label','title','alt','placeholder'].map((a) => el.getAttribute(a) || '').join(' ')).replace(/\s+/g, ' ').trim().slice(0, 90) === t)) || null; }, { t: it.text, viaAttr: it.viaAttr, tag: it.tag });
      const el = h.asElement(); if (!el) { summary.push({ label, vw, route, i, it, shot: false }); continue; }
      try { await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(150); await el.screenshot({ path: path.join(dir, `${String(i).padStart(2, '0')}-${it.tag}${it.cls ? '.' + it.cls : ''}.png`) }); summary.push({ label, vw, route, i, it, shot: true }); } catch (e) { summary.push({ label, vw, route, i, it, shot: false, err: String(e.message).slice(0, 80) }); }
    }
  }
  // home: reel geometry
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const reel = await page.evaluate(() => { const r = document.querySelector('.coverReel') || document.querySelector('[class*=coverReel]'); const head = document.querySelector('.coverReelHead'); const k = document.querySelector('.coverReelKicker'); const h1 = document.querySelector('h1'); const b = (x) => x ? (({ top: Math.round(x.getBoundingClientRect().top + scrollY), h: Math.round(x.getBoundingClientRect().height), w: Math.round(x.getBoundingClientRect().width) })) : null; return { reel: b(r), head: b(head), kicker: k ? { ...b(k), text: k.textContent.trim(), tag: k.tagName, fs: getComputedStyle(k).fontSize, lines: Math.round(k.getBoundingClientRect().height / parseFloat(getComputedStyle(k).lineHeight)) } : null, h1: h1 ? { ...b(h1), text: h1.textContent.trim().slice(0, 60) } : null, docH: document.documentElement.scrollHeight, nextSectionTop: (() => { const s = document.querySelector('main > section:nth-of-type(2), main > *:nth-child(2)'); return s ? Math.round(s.getBoundingClientRect().top + scrollY) : null; })() }; });
  summary.push({ label, vw, route: '/', reel });
  await page.screenshot({ path: path.join(out, label, `home-${vw}-viewport.png`) });
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 1));
for (const s of summary) console.log(s.reel ? `${s.label} ${s.vw} / reel=${JSON.stringify(s.reel)}` : `${s.label} ${s.vw} ${s.route} #${s.i} ${s.shot ? 'shot' : 'NOSHOT ' + (s.err || '')} <${s.it.tag}${s.it.cls ? '.' + s.it.cls : ''}> ${s.it.viaAttr ? '[attr] ' : ''}"${s.it.text.slice(0, 50)}" fs=${s.it.fs} fw=${s.it.fw} ${s.it.ff} ${s.it.w}x${s.it.h} lines≈${s.it.lines}${s.it.overflowX ? ' OVERFLOW-X' : ''}${s.it.inFooter ? ' footer' : ''}${s.it.inHeader ? ' header' : ''}`);
await browser.close();
