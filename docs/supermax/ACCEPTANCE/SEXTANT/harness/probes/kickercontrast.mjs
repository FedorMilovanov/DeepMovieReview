// SEXTANT probe: pixel contrast of the plate kicker (`.filmEntryPlateKicker`) across widths, before/after a proposed
// top-scrim CSS injected ONLY into this browser session (no product change). Chromium only.
// usage: node kickercontrast.mjs <label:port> <path> [<css-file>]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { createRequire } from 'node:module';
const pwDir = '/tmp/arena-browser/node_modules'; const imp = async (r) => import(pathToFileURL(path.join(pwDir, r)).href);
const { chromium } = await imp('playwright/index.mjs');
const pkg = await imp('@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const require = createRequire('/home/user/DeepMovieReview/package.json'); const sharp = require('sharp');
const [labelPort, route = '/films/the-truman-show?spoilers=full', cssFile] = process.argv.slice(2); const [label, port] = labelPort.split(':');
const out = '/tmp/acc/kicker'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox'] });
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
const parseColor = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return hex(s); const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2]]; };
const widths = [320, 360, 375, 390, 412, 414, 1440];
for (const stage of cssFile ? ['before', 'after'] : ['before']) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load', timeout: 60000 });
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important} *{animation:none!important;transition:none!important}' });
    await page.waitForTimeout(2500);
    if (stage === 'after') { await page.addStyleTag({ content: fs.readFileSync(cssFile, 'utf8') }); await page.waitForTimeout(600); }
    const plate = page.locator('.filmEntryPlate').first();
    const info = await plate.evaluate((root) => {
      const k = root.querySelector('.filmEntryPlateKicker') || root.querySelector('[class*=Kicker]');
      if (!k) return null;
      const rr = root.getBoundingClientRect(), kr = k.getBoundingClientRect();
      const cs = getComputedStyle(k);
      const copy = root.querySelector('.filmEntryPlateCopy'); const ccs = copy ? getComputedStyle(copy) : null;
      const after = copy ? getComputedStyle(copy, '::after') : null;
      return { color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, text: k.textContent.trim().slice(0, 40), box: { x: kr.left - rr.left, y: kr.top - rr.top, w: kr.width, h: kr.height }, plate: { w: rr.width, h: rr.height }, copyPos: ccs ? ccs.position : null, copyBeforeBg: ccs ? getComputedStyle(copy, '::before').backgroundImage.slice(0, 80) : null, afterBg: after ? after.backgroundImage.slice(0, 80) : null, afterContent: after ? after.content : null };
    });
    if (!info) { console.log(`${label} ${stage} ${w}: no kicker`); await ctx.close(); continue; }
    const shot = await plate.screenshot({ path: `${out}/${stage}-${w}.png` });
    const img = sharp(shot); const meta = await img.metadata();
    const { data } = await img.raw().toBuffer({ resolveWithObject: true });
    const S = 2; // DPR
    const x0 = Math.max(0, Math.floor(info.box.x * S)), y0 = Math.max(0, Math.floor(info.box.y * S)), x1 = Math.min(meta.width, Math.ceil((info.box.x + info.box.w) * S)), y1 = Math.min(meta.height, Math.ceil((info.box.y + info.box.h) * S));
    const tc = parseColor(info.color);
    const px = (x, y) => { const i = (y * meta.width + x) * 3; return [data[i], data[i + 1], data[i + 2]]; };
    const W = x1 - x0, H = y1 - y0; const glyph = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [r, g, b] = px(x0 + x, y0 + y); const d = Math.sqrt((r - tc[0]) ** 2 + (g - tc[1]) ** 2 + (b - tc[2]) ** 2); if (d < 70) glyph[y * W + x] = 1; }
    // halo = within 2px of glyph; near-bg = within 14px of glyph, outside halo
    const halo = new Uint8Array(W * H), near = new Uint8Array(W * H); const R1 = 2, R2 = 14;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!glyph[y * W + x]) continue; for (let dy = -R2; dy <= R2; dy++) for (let dx = -R2; dx <= R2; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= H || xx >= W) continue; const dd = Math.max(Math.abs(dx), Math.abs(dy)); if (dd <= R1) halo[yy * W + xx] = 1; else near[yy * W + xx] = 1; } }
    const tiles = 4; const per = [];
    for (let t = 0; t < tiles; t++) {
      const tx0 = Math.floor(t * W / tiles), tx1 = Math.floor((t + 1) * W / tiles); let worst = null, med = null; const ls = [];
      for (let y = 0; y < H; y++) for (let x = tx0; x < tx1; x++) { const i = y * W + x; if (halo[i] || !near[i]) continue; const [r, g, b] = px(x0 + x, y0 + y); const L = lum([r, g, b]); const rt = ratio(tc, [r, g, b]); ls.push(rt); if (worst === null || rt < worst) worst = rt; }
      if (ls.length) { ls.sort((a, b) => a - b); med = ls[Math.floor(ls.length / 2)]; }
      per.push({ tile: t + 1, min: worst === null ? null : Math.round(worst * 100) / 100, median: med === null ? null : Math.round(med * 100) / 100, n: ls.length });
    }
    const mins = per.map((p) => p.min).filter((v) => v !== null);
    console.log(`${label.padEnd(14)} ${stage.padEnd(6)} ${String(w).padEnd(5)} kicker "${info.text.slice(0, 24)}" color=${info.color} fs=${info.fs} box=${Math.round(info.box.x)},${Math.round(info.box.y)} ${Math.round(info.box.w)}x${Math.round(info.box.h)} plate=${Math.round(info.plate.w)}x${Math.round(info.plate.h)} copyPos=${info.copyPos} afterBg=${info.afterBg ? info.afterBg.slice(0, 40) : 'none'} tiles=${JSON.stringify(per.map((p) => [p.min, p.median]))} MIN=${mins.length ? Math.min(...mins) : 'n/a'}`);
    await ctx.close();
  }
}
await browser.close();
