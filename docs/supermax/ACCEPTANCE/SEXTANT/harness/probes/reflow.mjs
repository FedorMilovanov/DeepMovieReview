// SEXTANT probe: WCAG 1.4.10 Reflow (320 CSS px) and 1.4.12 Text Spacing on every route of one build.
// Usage: LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node reflow.mjs http://127.0.0.1:4112 routes.json
// Chromium-only. Read-only: loads pages, never modifies the application.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
// Same resolution as accept.mjs: tools live outside the repository (see MATRIX.md «Как воспроизвести»).
const pwDir = process.env.PW || '/tmp/arena-browser/node_modules';
const imp = async (rel) => { const p = path.join(pwDir, rel); try { return await import(pathToFileURL(p).href); } catch (e) { console.error(`cannot import ${p}: ${e.message}`); process.exit(2); } };
const { chromium } = await imp('playwright/index.mjs');
const chromiumPkg = await imp('@sparticuz/chromium/build/index.js');
const C = chromiumPkg.default && typeof chromiumPkg.default.executablePath === 'function' ? chromiumPkg.default : chromiumPkg;

const [base, routesFile] = process.argv.slice(2);
if (!base || !routesFile) { console.error('usage: reflow.mjs <base> <routes.json>'); process.exit(2); }
const routes = JSON.parse(fs.readFileSync(routesFile, 'utf8'));
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const measure = () => {
  const vw = document.documentElement.clientWidth;
  const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  const offenders = [];
  if (sw > vw + 1) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1) {
        // skip elements clipped by an overflow ancestor (not real overflow)
        let p = el.parentElement, clipped = false;
        while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') { clipped = true; break; } p = p.parentElement; }
        if (!clipped) offenders.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} right=${Math.round(r.right)} «${(el.innerText || '').replace(/\s+/g, ' ').slice(0, 30)}»`);
      }
      if (offenders.length >= 4) break;
    }
  }
  // text clipped by a fixed-height container (overflow hidden/clip/auto with scroll) that actually contains text
  const clipped = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.overflowY === 'visible' && cs.overflowX === 'visible') continue;
    if (cs.overflowY !== 'hidden' && cs.overflowY !== 'clip') continue; // scrollable containers are usable, not clipped
    if (el.scrollWidth === 0 && el.scrollHeight === 0) continue;
    if ((el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) && (el.innerText || '').trim()) {
      clipped.push(`${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''} «${(el.innerText || '').replace(/\s+/g, ' ').slice(0, 28)}» ${el.clientWidth}x${el.clientHeight}/${el.scrollWidth}x${el.scrollHeight}`);
    }
    if (clipped.length >= 6) break;
  }
  return { vw, sw, offenders, clippedCount: clipped.length, clipped };
};

const TEXT_SPACING = `*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}`;
const rows = [];
for (const rt of routes) {
  const path = rt.paths[0];
  const ctx = await browser.newContext({ viewport: { width: 320, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(base + path, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1200);
    // scroll through so reveal-on-scroll content is laid out
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
    await page.waitForTimeout(300);
    const plain = await page.evaluate(measure);
    await page.addStyleTag({ content: TEXT_SPACING });
    await page.waitForTimeout(400);
    const spaced = await page.evaluate(measure);
    rows.push({ surface: rt.surface, path, status: resp ? resp.status() : null, ...plain, spacedSw: spaced.sw, spacedOffenders: spaced.offenders, spacedClipped: spaced.clipped });
    const newClipped = spaced.clipped.filter((c) => !plain.clipped.includes(c));
    console.log(`${rt.surface.padEnd(13)} ${String(resp ? resp.status() : '—').padEnd(4)} 320px: scrollWidth ${plain.sw}${plain.sw > plain.vw + 1 ? ' ❌ ' + plain.offenders.join(' | ') : ' ✓'}   text-spacing: ${spaced.sw}${spaced.sw > spaced.vw + 1 ? ' ❌ ' + spaced.offenders.join(' | ') : ' ✓'}   clipped text: ${plain.clippedCount}${newClipped.length ? ' ⚠ +' + newClipped.length + ' ' + newClipped.slice(0, 3).join(' | ') : ''}`);
  } catch (e) {
    rows.push({ surface: rt.surface, path, error: String(e).slice(0, 200) });
    console.log(`${rt.surface.padEnd(13)} ERROR ${String(e).slice(0, 120)}`);
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(process.env.REFLOW_OUT || '/tmp/acc/reflow.json', JSON.stringify({ base, viewport: '320x800', rows }, null, 1));
