// SEXTANT probe: pixel contrast of the reel card texts (`.coverReelCard`) AFTER scrolling the horizontal track to the
// end — the acceptance detector and the CI rendered-contrast audit skip these nodes while the card is clipped by the
// track (`overflow-x`), which CI reports as "missing owners". Cross-checks IRIS's #160 7314775633 numbers. Chromium only.
// usage: node reelcontrast.mjs <label:port> [<path>=/] [<widths>=390,320,1440]
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { createRequire } from 'node:module';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs');
const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const require = createRequire('/home/user/DeepMovieReview/package.json'); const sharp = require('sharp');
const [labelPort, route = '/', widthsArg = '390,320,1440'] = process.argv.slice(2); const [label, port] = labelPort.split(':');
const out = '/tmp/acc/reel'; import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox'] });
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
const parseColor = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); const p = m ? m[1].split(/[,\s/]+/).filter(Boolean).map(Number) : s.replace('#', '').match(/.{2}/g).map((h) => parseInt(h, 16)); return [p[0], p[1], p[2]]; };
const SEL = ['.coverReelIndex', '.coverReelTitle', '.coverReelMeta > small:first-of-type', '.coverReelAvailability', '.coverReelCta']; // year is a nested <small> with its own color
for (const w of widthsArg.split(',').map(Number)) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load', timeout: 60000 });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important} *{animation:none!important;transition:none!important}' });
  await page.waitForTimeout(2500);
  const card = page.locator('.coverReelCard').last();
  const geo = await card.evaluate((root) => {
    const track = root.closest('.coverReelTrack'); const rr = root.getBoundingClientRect(), tr = track.getBoundingClientRect();
    return { before: { cardX: Math.round(rr.left), cardRight: Math.round(rr.right), trackLeft: Math.round(tr.left), trackRight: Math.round(tr.right), scrollLeft: track.scrollLeft, scrollWidth: track.scrollWidth, clientWidth: track.clientWidth }, card: { w: rr.width, h: rr.height } };
  });
  await page.locator('.coverReelSection, .coverReel').first().screenshot({ path: `${out}/reel-${w}-before-scroll.png` });
  await card.evaluate((root) => { const t = root.closest('.coverReelTrack'); t.scrollLeft = t.scrollWidth; });
  await page.waitForTimeout(800);
  const after = await card.evaluate((root) => { const t = root.closest('.coverReelTrack'); const rr = root.getBoundingClientRect(), tr = t.getBoundingClientRect(); return { scrollLeft: t.scrollLeft, cardX: Math.round(rr.left), cardRight: Math.round(rr.right), trackLeft: Math.round(tr.left), trackRight: Math.round(tr.right) }; });
  await page.locator('.coverReelSection, .coverReel').first().screenshot({ path: `${out}/reel-${w}-after-scroll.png` });
  const shot = await card.screenshot({ path: `${out}/card-${w}.png` }); const img = sharp(shot); const meta = await img.metadata();
  const { data } = await img.raw().toBuffer({ resolveWithObject: true }); const S = 2;
  const items = await card.evaluate((root, sel) => { const rr = root.getBoundingClientRect(); return sel.map((s) => { const e = root.querySelector(s); if (!e) return { s, missing: true }; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); const tr = document.createRange(); tr.selectNodeContents(e); const rangeRects = [...tr.getClientRects()].filter((q) => q.width > 0 && q.height > 0); const first = rangeRects[0] || r; return { s, text: (e.textContent || '').trim().slice(0, 30), color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, box: { x: first.left - rr.left, y: first.top - rr.top, w: first.width, h: first.height }, visible: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 }; }); }, SEL);
  console.log(`${label.padEnd(14)} reel ${String(w).padEnd(5)} track before=${JSON.stringify(geo.before)} after=${JSON.stringify(after)} card=${Math.round(geo.card.w)}x${Math.round(geo.card.h)}`);
  for (const it of items) {
    if (it.missing || !it.visible) { console.log(`   ${it.s.padEnd(24)} ${it.missing ? 'missing' : 'hidden'}`); continue; }
    const x0 = Math.max(0, Math.floor(it.box.x * S)), y0 = Math.max(0, Math.floor(it.box.y * S)), x1 = Math.min(meta.width, Math.ceil((it.box.x + it.box.w) * S)), y1 = Math.min(meta.height, Math.ceil((it.box.y + it.box.h) * S));
    if (x1 <= x0 || y1 <= y0) { console.log(`   ${it.s.padEnd(24)} "${it.text}" outside card crop`); continue; }
    const tc = parseColor(it.color); const px = (x, y) => { const i = (y * meta.width + x) * 3; return [data[i], data[i + 1], data[i + 2]]; };
    const W = x1 - x0, H = y1 - y0; const glyph = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [r, g, b] = px(x0 + x, y0 + y); if (Math.sqrt((r - tc[0]) ** 2 + (g - tc[1]) ** 2 + (b - tc[2]) ** 2) < 70) glyph[y * W + x] = 1; }
    const halo = new Uint8Array(W * H), near = new Uint8Array(W * H); const R1 = 2, R2 = 14; let ng = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!glyph[y * W + x]) continue; ng++; for (let dy = -R2; dy <= R2; dy++) for (let dx = -R2; dx <= R2; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= H || xx >= W) continue; const dd = Math.max(Math.abs(dx), Math.abs(dy)); if (dd <= R1) halo[yy * W + xx] = 1; else near[yy * W + xx] = 1; } }
    const ls = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (halo[i] || !near[i]) continue; const [r, g, b] = px(x0 + x, y0 + y); ls.push(ratio(tc, [r, g, b])); }
    ls.sort((a, b) => a - b); const min = ls[0], med = ls[Math.floor(ls.length / 2)];
    console.log(`   ${it.s.padEnd(24)} "${it.text}" color=${it.color} fs=${it.fs} fw=${it.fw} glyphs=${ng} box=${Math.round(it.box.x)},${Math.round(it.box.y)} ${Math.round(it.box.w)}x${Math.round(it.box.h)} ring=${ls.length} MIN=${min ? Math.round(min * 100) / 100 : 'n/a'} MED=${med ? Math.round(med * 100) / 100 : 'n/a'}`);
  }
  await ctx.close();
}
await browser.close();
