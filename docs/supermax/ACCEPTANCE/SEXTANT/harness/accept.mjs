#!/usr/bin/env node
// SEXTANT · visual & browser acceptance harness (Chromium via Playwright, axe-core, own rendered-contrast)
// Docs-only tooling. Never modifies the application under test.
//
// Usage:
//   node accept.mjs --base=http://127.0.0.1:4106 --label=main@4fc661b --out=/tmp/acc/main \
//        [--pw=/tmp/arena-browser/node_modules] [--routes=routes.json] [--only=home,film] \
//        [--modes=screen,reduced,forced,nojs,print] [--maxtab=60]
//
// Modes (per surface × viewport desktop 1440×900 / mobile 390×844):
//   screen  — metrics, viewport + full-page screenshots (after scroll-through so IO-reveals fire),
//             rendered contrast (WCAG AA, text vs sampled rendered background, opacity-aware),
//             axe-core (wcag2a/2aa/21aa/22aa), keyboard/focus walk (Tab × maxtab)
//   reduced — prefers-reduced-motion: reduce → running animations at load and during scroll,
//             text stuck invisible (effective opacity < 0.1), scroll-behavior, full-page screenshot
//   forced  — forced-colors: active → background-clip:text / text-fill-color:transparent counts, screenshot
//   nojs    — JavaScript disabled → metrics + full-page screenshot (SSR completeness)
//   print   — print media emulation → metrics + full-page screenshot (desktop viewport only)
//
// NOT covered here (must be reported as NOT RUN, never PASS): Firefox, WebKit, NVDA, VoiceOver, real devices.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const argv = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)=(.*)$/s);
  return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1'];
}));
const need = (k) => { if (!argv[k]) { console.error(`missing --${k}`); process.exit(2); } return argv[k]; };
const base = need('base').replace(/\/+$/, '');
const label = need('label');
const out = need('out');
const here = path.dirname(fileURLToPath(import.meta.url));
const pwDir = argv.pw || '/tmp/arena-browser/node_modules';
const routesFile = argv.routes || path.join(here, 'routes.json');
const only = argv.only ? new Set(argv.only.split(',')) : null;
const modes = new Set((argv.modes || 'screen,reduced,forced,nojs,print').split(','));
const maxTab = Number(argv.maxtab || 60);
const settleMs = Number(argv.settle || 4000);
fs.mkdirSync(out, { recursive: true });

const imp = async (rel) => {
  const p = path.join(pwDir, rel);
  try { return await import(pathToFileURL(p).href); } catch (e) { console.error(`cannot import ${p}: ${e.message}`); process.exit(2); }
};
const { chromium } = await imp('playwright/index.mjs');
const chromiumPkg = await imp('@sparticuz/chromium/build/index.js'); // @sparticuz/chromium@153 exports "./build/index.js"
const { PNG } = await imp('pngjs/lib/png.js');
const axePath = path.join(pwDir, 'axe-core', 'axe.min.js');

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function settle(page, waitAnimations = true, maxMs = settleMs) {
  await page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true)).catch(() => {});
  if (!waitAnimations) { await page.waitForTimeout(300); return { running: await runningAnimations(page) }; }
  const t0 = Date.now();
  let running = 0;
  while (Date.now() - t0 < maxMs) {
    running = await runningAnimations(page);
    if (running === 0) break;
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(250);
  return { running };
}
const runningAnimations = (page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length).catch(() => -1);

// Scroll through the page so IntersectionObserver-driven reveals fire before a full-page capture.
// scroll-behavior is forced to 'auto' during the walk (restored afterwards) and we wait until the
// page is really back at scrollY=0 — otherwise smooth scrolling leaves fixed elements offset in the capture.
async function scrollThrough(page) {
  return page.evaluate(async () => {
    const html = document.documentElement, body = document.body;
    const prevHtml = html.style.scrollBehavior, prevBody = body ? body.style.scrollBehavior : undefined;
    html.style.scrollBehavior = 'auto'; if (body) body.style.scrollBehavior = 'auto';
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8));
    let maxRunning = 0;
    for (let y = 0; y < html.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
      const n = document.getAnimations().filter((a) => a.playState === 'running').length;
      if (n > maxRunning) maxRunning = n;
    }
    window.scrollTo(0, 0);
    for (let i = 0; i < 20 && window.scrollY !== 0; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 400));
    html.style.scrollBehavior = prevHtml; if (body) body.style.scrollBehavior = prevBody ?? '';
    return { height: html.scrollHeight, maxRunning, scrollY: window.scrollY };
  });
}

// Faithful full-page capture: tile-by-tile screenshots with the REAL viewport (scroll-behavior forced to auto),
// animations disabled, stitched in page coordinates. Avoids Chromium's fullPage capture, which expands the
// viewport to the document height and re-lays out 100vh/sticky/pinned sections (observed on GM-02 film page).
async function stitchedScreenshot(page, filePath) {
  const { h, vh, vw } = await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; return { h: document.documentElement.scrollHeight, vh: innerHeight, vw: innerWidth }; });
  const tiles = [];
  for (let y = 0; y < h; y += vh) {
    const actual = await page.evaluate((y) => { window.scrollTo(0, y); return window.scrollY; }, y);
    await page.waitForTimeout(150);
    tiles.push({ y: actual, buf: await page.screenshot({ animations: 'disabled' }) });
    if (actual + vh >= h) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  const full = new PNG({ width: vw, height: h });
  for (const t of tiles) { const p = PNG.sync.read(t.buf); const hh = Math.min(p.height, h - t.y); PNG.bitblt(p, full, 0, 0, vw, hh, 0, t.y); }
  fs.writeFileSync(filePath, PNG.sync.write(full));
  return { width: vw, height: h, tiles: tiles.length };
}

async function metrics(page, resp) {
  let htmlBytes = null;
  try { htmlBytes = (await resp.body()).length; } catch {}
  const m = await page.evaluate(() => {
    const q = (s) => document.querySelectorAll(s);
    const txt = document.body ? document.body.innerText.trim() : '';
    const res = performance.getEntriesByType('resource');
    return {
      title: document.title,
      lang: document.documentElement.lang || null,
      description: (document.querySelector('meta[name="description"]') || {}).content || null,
      canonical: (document.querySelector('link[rel="canonical"]') || {}).href || null,
      robots: (document.querySelector('meta[name="robots"]') || {}).content || null,
      h1: q('h1').length,
      h1text: [...q('h1')].map((h) => h.innerText.trim().slice(0, 80)),
      h2: q('h2').length,
      h3: q('h3').length,
      text: txt.length,
      words: txt ? txt.split(/\s+/).length : 0,
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      imgs: q('img').length,
      imgNoAlt: [...q('img')].filter((i) => !i.hasAttribute('alt')).length,
      links: q('a[href]').length,
      buttons: q('button').length,
      height: document.documentElement.scrollHeight,
      resources: res.length,
      resourceKB: Math.round(res.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024),
    };
  }).catch(() => null);
  return { status: resp ? resp.status() : null, url: page.url(), htmlBytes, ...m };
}

// ---------- rendered contrast (own implementation, tile-based) ----------
// Why tiles: page coordinates are NOT scroll-invariant on pages with scroll-linked layout (shrinking hero,
// sticky/pinned sections), and Chromium's fullPage capture re-lays out 100vh sections. So we scroll the real
// viewport tile by tile, and for every tile measure text nodes that lie fully inside it in client coordinates
// against the pixels of that very tile screenshot. Animations are finished/cancelled before each capture so
// measurement and pixels describe the same (final) state.
const parseColor = (c) => {
  if (!c) return null;
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 && !isNaN(p[3]) ? p[3] : 1 };
};
const lum = ({ r, g, b }) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
const blend = (fg, bg, a) => ({ r: a * fg.r + (1 - a) * bg.r, g: a * fg.g + (1 - a) * bg.g, b: a * fg.b + (1 - a) * bg.b });
const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const dist = (p, q) => Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b);

// In-page: finish/cancel animations, then list text nodes fully inside the viewport (client coords).
async function collectTile(page) {
  return page.evaluate(() => {
    for (const a of document.getAnimations()) { try { a.finish(); } catch { try { a.cancel(); } catch {} } }
    const out = [];
    const vw = innerWidth, vh = innerHeight;
    if (!window.__sxtCanvas) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; window.__sxtCanvas = cv.getContext('2d', { willReadFrequently: true }); window.__sxtCache = new Map(); }
    const cx = window.__sxtCanvas, ccache = window.__sxtCache;
    const resolveColor = (c) => {
      if (ccache.has(c)) return ccache.get(c);
      cx.clearRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data; const v = `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${(d[3] / 255).toFixed(3)})`;
      ccache.set(c, v); return v;
    };
    window.__sxtCounter = window.__sxtCounter || 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && !/^(script|style|noscript|template|svg)$/i.test(n.parentElement.tagName) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t.length < 2) continue;
      const el = n.parentElement;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      // closed <details> keeps layout boxes but paints nothing (content-visibility on ::details-content)
      if (el.checkVisibility && !el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: false, visibilityProperty: true })) { window.__sxtHidden = (window.__sxtHidden || 0) + 1; continue; }
      const range = document.createRange(); range.selectNodeContents(n);
      const rr = range.getClientRects();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const r of rr) { if (r.width < 1 || r.height < 1) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); }
      if (!isFinite(x0)) continue;
      // intersect with clipping ancestors (overflow != visible): collapsed accordions keep layout boxes but paint nothing
      let vx0 = x0, vy0 = y0, vx1 = x1, vy1 = y1, clippedBy = null;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === 'visible' && acs.overflowY === 'visible') continue;
        const ar = a.getBoundingClientRect();
        const nx0 = Math.max(vx0, ar.left), ny0 = Math.max(vy0, ar.top), nx1 = Math.min(vx1, ar.right), ny1 = Math.min(vy1, ar.bottom);
        if (nx1 - nx0 < 1 || ny1 - ny0 < 1) { clippedBy = a.tagName.toLowerCase() + '.' + String(a.className).split(' ')[0]; break; }
        vx0 = nx0; vy0 = ny0; vx1 = nx1; vy1 = ny1;
      }
      if (clippedBy) { window.__sxtClipped = (window.__sxtClipped || 0) + 1; continue; }
      if ((vx1 - vx0) * (vy1 - vy0) < 0.5 * (x1 - x0) * (y1 - y0)) { window.__sxtClipped = (window.__sxtClipped || 0) + 1; continue; }
      x0 = vx0; y0 = vy0; x1 = vx1; y1 = vy1;
      if (x0 < 0 || y0 < 0 || x1 > vw || y1 > vh) continue; // not fully inside this tile
      let op = 1, a = el;
      while (a && a.nodeType === 1) { op *= parseFloat(getComputedStyle(a).opacity || '1'); a = a.parentElement; }
      if (op < 0.1) continue;
      if (!el.dataset.sxtId) el.dataset.sxtId = String(++window.__sxtCounter);
      const fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10);
      out.push({
        id: el.dataset.sxtId, t: t.slice(0, 70), tag: el.tagName.toLowerCase(),
        x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0),
        color: resolveColor(cs.color), fs, fw: isNaN(fw) ? 400 : fw, op,
        clip: cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text',
        fill: /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0\s*\)$/.test(resolveColor(cs.webkitTextFillColor || cs.color)),
      });
    }
    return { scrollY: window.scrollY, els: out, clipped: window.__sxtClipped || 0, hidden: window.__sxtHidden || 0 };
  });
}

// Sample one tile: text nodes (client coords) vs pixels of the tile PNG.
function sampleTile(png, els, scrollY, state) {
  const W = png.width, H = png.height, D = png.data;
  for (const e of els) {
    if (state.seen.has(e.id)) continue;
    state.seen.add(e.id);
    const x0 = Math.max(0, e.x), y0 = Math.max(0, e.y), x1 = Math.min(W, e.x + e.w), y1 = Math.min(H, e.y + e.h);
    if (x1 - x0 < 2 || y1 - y0 < 2) { state.skipped.offpage++; continue; }
    const hist = new Map();
    const area = (x1 - x0) * (y1 - y0);
    const stride = area > 40000 ? 2 : 1;
    for (let y = y0; y < y1; y += stride) for (let x = x0; x < x1; x += stride) {
      const i = (y * W + x) * 4; const k = ((D[i] >> 3) << 10) | ((D[i + 1] >> 3) << 5) | (D[i + 2] >> 3);
      const b = hist.get(k) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += D[i]; b.g += D[i + 1]; b.b += D[i + 2]; hist.set(k, b);
    }
    const total = [...hist.values()].reduce((s, b) => s + b.n, 0) || 1;
    const bins = [...hist.entries()].map(([k, b]) => ({ k, n: b.n / total, r: b.r / b.n, g: b.g / b.n, b: b.b / b.n })).sort((a, b) => b.n - a.n);
    if (!bins.length) continue;
    const large = e.fs >= 24 || (e.fs >= 18.66 && e.fw >= 700);
    const required = large ? 3 : 4.5;
    let text = parseColor(e.color);
    let src = 'computed';
    if (!text || e.clip || e.fill) {
      const bgc = bins[0]; let best = null;
      for (const b of bins.slice(0, 12)) { if (b === bgc) continue; const d = Math.abs(lum(b) - lum(bgc)); if (!best || d > best.d) best = { ...b, d }; }
      if (!best) { state.skipped.parse++; continue; }
      text = { r: best.r, g: best.g, b: best.b, a: 1 }; src = e.clip ? 'pixels(clip-text)' : 'pixels';
    }
    const far = bins.filter((b) => b.n >= 0.02 && dist(b, text) > 60);
    let bg, ratio, minRatio = null, failShare, bgVaries = false;
    if (!far.length) { bg = bins[0]; ratio = contrast(blend(text, bg, text.a * e.op), bg); failShare = 1; }
    else {
      const bgShare = far.reduce((s, b) => s + b.n, 0);
      let failing = 0;
      for (const b of far) { const r = contrast(blend(text, b, text.a * e.op), b); if (minRatio === null || r < minRatio) minRatio = r; if (r < required) failing += b.n; }
      failShare = failing / bgShare;
      bg = far[0];
      ratio = contrast(blend(text, bg, text.a * e.op), bg);
      const spread = far.filter((b) => b.n >= 0.10).map((b) => lum(b));
      bgVaries = spread.length > 1 && (Math.max(...spread) - Math.min(...spread)) > 0.15;
    }
    const verdict = failShare > 0.5 ? 'fail' : failShare > 0.2 ? 'partial' : 'pass';
    const rec = { text: e.t, tag: e.tag, fs: Math.round(e.fs * 10) / 10, fw: e.fw, ratio: Math.round(ratio * 100) / 100, minRatio: minRatio === null ? null : Math.round(minRatio * 100) / 100, failShare: Math.round(failShare * 100) / 100, verdict, required, color: hex(blend(text, bg, text.a * e.op)), bg: hex(bg), src, bgVaries, op: Math.round(e.op * 100) / 100, box: [e.x, e.y + scrollY, e.w, e.h], tile: { x: e.x, y: e.y, w: e.w, h: e.h } };
    state.checked.push(rec);
    if (verdict === 'fail') state.failures.push(rec);
    else if (verdict === 'partial') state.partial.push(rec);
    if (verdict !== 'pass' && state.crops.length < 40) state.crops.push({ rec, tile: state.tileIndex });
  }
}

// Full pass: scroll tile by tile, capture, measure; stitch tiles into one evidence image; cut crops of failures.
async function tiledContrast(page, outPrefix) {
  const { h, vh, vw } = await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; return { h: document.documentElement.scrollHeight, vh: innerHeight, vw: innerWidth }; });
  const state = { seen: new Set(), checked: [], failures: [], partial: [], crops: [], skipped: { parse: 0, offpage: 0 }, tileIndex: 0 };
  const tiles = [];
  const step = Math.max(200, vh - 120);
  for (let y = 0; y < h; y += step) {
    const actual = await page.evaluate((y) => { window.scrollTo(0, y); return window.scrollY; }, y);
    await page.waitForTimeout(150);
    const buf = await page.screenshot({ animations: 'disabled' });
    const png = PNG.sync.read(buf);
    const { els, clipped, hidden } = await collectTile(page);
    state.skipped.clipped = Math.max(state.skipped.clipped || 0, clipped);
    state.skipped.hidden = Math.max(state.skipped.hidden || 0, hidden);
    sampleTile(png, els, actual, state);
    tiles.push({ y: actual, png });
    state.tileIndex++;
    if (actual + vh >= h) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  // stitched evidence image
  const full = new PNG({ width: vw, height: h });
  for (const t of tiles) PNG.bitblt(t.png, full, 0, 0, vw, Math.min(t.png.height, h - t.y), 0, t.y);
  fs.writeFileSync(`${outPrefix}-full.png`, PNG.sync.write(full));
  // crops
  let n = 0;
  for (const c of state.crops) {
    const t = tiles[c.tile]; const r = c.rec.tile; const pad = 24;
    const x0 = Math.max(0, r.x - pad), y0 = Math.max(0, r.y - pad), x1 = Math.min(t.png.width, r.x + r.w + pad), y1 = Math.min(t.png.height, r.y + r.h + pad);
    const w = x1 - x0, hh = y1 - y0; if (w < 2 || hh < 2) continue;
    const dst = new PNG({ width: w, height: hh }); PNG.bitblt(t.png, dst, x0, y0, w, hh, 0, 0);
    fs.writeFileSync(`${outPrefix}.fail${String(++n).padStart(2, '0')}.png`, PNG.sync.write(dst));
  }
  const uniq = new Set(state.failures.map((f) => `${f.color}|${f.bg}|${f.fs}|${f.fw}`));
  return {
    method: 'tiles', tiles: tiles.length, width: vw, height: h,
    checked: state.checked.length, failed: state.failures.length, partial: state.partial.length, distinctFailures: uniq.size,
    largeTextFailures: state.failures.filter((f) => f.required === 3).length,
    worst: state.failures.slice().sort((a, b) => a.ratio - b.ratio)[0] || null,
    lowest: state.checked.slice().sort((a, b) => a.ratio - b.ratio).slice(0, 6).map((c) => ({ text: c.text, tag: c.tag, fs: c.fs, ratio: c.ratio, required: c.required, color: c.color, bg: c.bg, bgVaries: c.bgVaries, src: c.src })),
    bgVariesCount: state.checked.filter((c) => c.bgVaries).length,
    pixelSourceCount: state.checked.filter((c) => c.src !== 'computed').length,
    failures: state.failures.slice(0, 40),
    partialSamples: state.partial.slice(0, 12).map((p) => ({ text: p.text, tag: p.tag, fs: p.fs, ratio: p.ratio, minRatio: p.minRatio, failShare: p.failShare, required: p.required, color: p.color, bg: p.bg, box: p.box, src: p.src })),
    crops: n,
    skipped: state.skipped,
  };
}

// ---------- axe ----------
async function axeRun(page) {
  await page.addScriptTag({ path: axePath });
  const r = await page.evaluate(async () => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }));
  return r.violations.map((v) => ({
    id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length,
    tags: v.tags.filter((t) => /^wcag\d/.test(t)),
    targets: v.nodes.slice(0, 6).map((n) => n.target.join(' ')),
    html: (v.nodes[0] && v.nodes[0].html || '').slice(0, 160),
    failure: ((v.nodes[0] && v.nodes[0].failureSummary) || '').replace(/\s+/g, ' ').slice(0, 220),
  }));
}

// ---------- keyboard / focus ----------
async function keyboardWalk(page, url) {
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await settle(page);
  const tabbable = await page.evaluate(() => [...document.querySelectorAll('a[href],area[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),iframe')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }).length);
  const positiveTabindex = await page.evaluate(() => [...document.querySelectorAll('[tabindex]')].filter((e) => parseInt(e.getAttribute('tabindex'), 10) > 0).length);
  const seq = [];
  for (let i = 0; i < maxTab; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      const visibleFocus = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (!!cs.boxShadow && cs.boxShadow !== 'none');
      const text = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      return { tag: el.tagName.toLowerCase(), id: el.id || undefined, text: text.slice(0, 60), href: el.getAttribute('href') || undefined, visibleFocus, inViewport: r.top < innerHeight && r.bottom > 0, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, key: el.tagName + (el.id ? '#' + el.id : '') + '|' + (el.getAttribute('href') || '') + '|' + text.slice(0, 40), color: cs.color, bg: cs.backgroundColor, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] };
    });
    seq.push(info ? { step: i + 1, ...info } : { step: i + 1, lost: true });
  }
  const live = seq.filter((s) => !s.lost);
  const keys = new Set(live.map((s) => s.key));
  const skipRe = /^(skip|пропустить|к содержанию|содержание|перейти к|навигация|navigation|меню|menu)/i;
  return {
    tabbable, positiveTabindex, steps: seq.length, distinct: keys.size, lostFocus: seq.length - live.length,
    invisibleFocus: live.filter((s) => !s.visibleFocus).map((s) => ({ step: s.step, tag: s.tag, text: s.text, outline: s.outline })),
    offscreenFocus: live.filter((s) => !s.inViewport).length,
    skipLinkFirst: !!(live[0] && skipRe.test(live[0].text || '')),
    firstFocus: live[0] ? { tag: live[0].tag, text: live[0].text, color: live[0].color, bg: live[0].bg, rect: live[0].rect, visibleFocus: live[0].visibleFocus } : null,
    first12: seq.slice(0, 12).map((s) => (s.lost ? '(focus left document)' : `${s.tag}${s.id ? '#' + s.id : ''} "${(s.text || '').slice(0, 32)}"${s.visibleFocus ? '' : ' [NO VISIBLE FOCUS]'}`)),
  };
}

// ---------- mode runners ----------
async function resolvePath(browser, route) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  try {
    if (route.discoverFrom) {
      const r = await page.goto(base + route.discoverFrom, { waitUntil: 'domcontentloaded', timeout: 60000 });
      if (!r || r.status() >= 400) return { path: null, status: r ? r.status() : null, note: `discover source ${route.discoverFrom} → ${r ? r.status() : 'no response'}` };
      const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
      const base0 = new URL(base).origin;
      const pick = hrefs.map((h) => (h.startsWith('http') ? h.replace(base0, '') : h)).find((h) => h.includes(route.pattern) && !h.endsWith(route.pattern) && !h.endsWith(route.discoverFrom));
      if (!pick) return { path: null, status: r.status(), note: `no link matching ${route.pattern} on ${route.discoverFrom}` };
      return { path: pick.split('#')[0], status: null, note: `discovered from ${route.discoverFrom}` };
    }
    const tried = [];
    for (const p of route.paths) {
      const r = await page.goto(base + p, { waitUntil: 'domcontentloaded', timeout: 60000 });
      const st = r ? r.status() : null;
      tried.push(`${p}→${st}`);
      if (st !== null && st < 400) return { path: p, status: st, note: tried.join(', ') };
    }
    return { path: null, status: null, note: tried.join(', ') };
  } finally { await ctx.close(); }
}

async function runMode(browser, mode, vpName, vp, url, outPrefix) {
  const opts = { viewport: mode === 'print' ? { width: 794, height: 1123 } : vp, deviceScaleFactor: 1 };
  if (mode === 'reduced') opts.reducedMotion = 'reduce';
  if (mode === 'forced') opts.forcedColors = 'active';
  if (mode === 'nojs') opts.javaScriptEnabled = false;
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const consoleErrors = [];
  const httpErrors = [];
  page.on('response', (r) => { if (r.status() >= 400) httpErrors.push(`${r.status()} ${r.url().replace(base, '')}`); });
  page.on('pageerror', (e) => consoleErrors.push(String(e.message).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  const res = { mode, viewport: vpName };
  try {
    if (mode === 'print') await page.emulateMedia({ media: 'print' });
    const t0 = Date.now();
    const resp = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    res.loadMs = Date.now() - t0;
    res.metrics = await metrics(page, resp);
    if (!resp || resp.status() >= 400) { res.skipped = 'http'; await ctx.close(); return res; }
    if (mode === 'nojs') {
      await page.waitForTimeout(500);
      await stitchedScreenshot(page, `${outPrefix}-full.png`);
    } else if (mode === 'print') {
      await page.waitForTimeout(500);
      await stitchedScreenshot(page, `${outPrefix}-full.png`);
    } else if (mode === 'reduced') {
      await settle(page, false);
      res.runningAtLoad = await runningAnimations(page);
      res.scrollBehavior = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
      res.scroll = await scrollThrough(page);
      res.runningAfterScroll = await runningAnimations(page);
      res.stuckInvisible = await page.evaluate(() => {
        const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode()) && out.length < 12) {
          const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t.length < 2) continue;
          const el = n.parentElement; if (!el) continue;
          const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          let op = 1, a = el; while (a && a.nodeType === 1) { op *= parseFloat(getComputedStyle(a).opacity || '1'); a = a.parentElement; }
          if (op < 0.1) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out.push({ tag: el.tagName.toLowerCase(), text: t.slice(0, 60), op: Math.round(op * 100) / 100, top: Math.round(r.top + scrollY) }); }
        }
        return out;
      });
      await stitchedScreenshot(page, `${outPrefix}-full.png`);
    } else if (mode === 'forced') {
      await settle(page);
      await scrollThrough(page);
      res.flags = await page.evaluate(() => {
        const all = [...document.querySelectorAll('body *')];
        const clipText = all.filter((e) => { const cs = getComputedStyle(e); return (cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text') && e.innerText && e.innerText.trim(); }).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]).slice(0, 10);
        const fillT = all.filter((e) => { const cs = getComputedStyle(e); return /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0\s*\)$/.test(cs.webkitTextFillColor || '') && e.innerText && e.innerText.trim(); }).length;
        const blend = all.filter((e) => { const cs = getComputedStyle(e); return cs.mixBlendMode && cs.mixBlendMode !== 'normal'; }).length;
        const bgImgNoText = all.filter((e) => { const cs = getComputedStyle(e); return cs.backgroundImage && cs.backgroundImage !== 'none' && !(e.innerText || '').trim() && e.getBoundingClientRect().width > 40; }).length;
        return { backgroundClipText: clipText.length, backgroundClipTextSamples: clipText, textFillTransparent: fillT, mixBlendMode: blend, decorativeBgImages: bgImgNoText };
      });
      res.contrast = await tiledContrast(page, outPrefix); // rendered contrast inside forced-colors (readability over posters)
    } else {
      // screen
      const s = await settle(page);
      res.runningAfterSettle = s.running;
      res.scroll = await scrollThrough(page);
      await page.screenshot({ path: `${outPrefix}.png` });
      res.contrast = await tiledContrast(page, outPrefix); // also writes ${outPrefix}-full.png and failure crops
      res.axe = await axeRun(page);
      res.keyboard = await keyboardWalk(page, url);
    }
    res.consoleErrors = consoleErrors.slice(0, 10);
    res.httpErrors = [...new Set(httpErrors)].slice(0, 10);
  } catch (e) {
    res.error = String(e && e.message || e).slice(0, 300);
  } finally { await ctx.close(); }
  return res;
}

// ---------- main ----------
const exe = await chromiumPkg.default.executablePath();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const routes = JSON.parse(fs.readFileSync(routesFile, 'utf8')).filter((r) => !only || only.has(r.surface));
const results = { label, base, startedAt: new Date().toISOString(), browser: browser.version(), modes: [...modes], viewports: VIEWPORTS, routes: [] };
// For --merge-into: snapshot the previous results BEFORE this run writes anything into the same directory.
let prevForMerge = null;
if (argv['merge-into']) { const t = path.join(argv['merge-into'], 'results.json'); if (fs.existsSync(t)) prevForMerge = JSON.parse(fs.readFileSync(t, 'utf8')); }
log(`browser ${browser.version()} · base ${base} · label ${label}`);
for (const r of routes) {
  const resolved = await resolvePath(browser, r);
  const entry = { surface: r.surface, path: resolved.path, resolve: resolved.note, runs: [] };
  if (!resolved.path) { entry.unavailable = true; results.routes.push(entry); log(`[${r.surface}] unavailable: ${resolved.note}`); continue; }
  const url = base + resolved.path;
  log(`[${r.surface}] ${resolved.path}`);
  for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
    for (const mode of modes) {
      if (mode === 'print' && vpName !== 'desktop') continue;
      const prefix = path.join(out, `${r.surface}.${vpName}.${mode}`);
      const res = await runMode(browser, mode, vpName, vp, url, prefix);
      entry.runs.push(res);
      const st = res.metrics ? res.metrics.status : res.error ? 'ERR' : '?';
      const extra = res.skipped ? ' skipped(http)' : res.mode === 'screen' ? ` contrast-fail=${res.contrast ? res.contrast.failed : '?'} partial=${res.contrast ? res.contrast.partial : '?'} axe=${res.axe ? res.axe.length : '?'} focus-invisible=${res.keyboard ? res.keyboard.invisibleFocus.length : '?'}` : res.mode === 'reduced' ? ` running@load=${res.runningAtLoad} maxRunning=${res.scroll ? res.scroll.maxRunning : '?'} stuck=${res.stuckInvisible ? res.stuckInvisible.length : '?'}` : res.mode === 'forced' ? ` clipText=${res.flags ? res.flags.backgroundClipText : '?'}` : '';
      log(`   ${vpName.padEnd(7)} ${mode.padEnd(7)} ${st} h1=${res.metrics ? res.metrics.h1 : '?'} words=${res.metrics ? res.metrics.words : '?'} overflowX=${res.metrics ? res.metrics.overflowX : '?'}${extra}${res.error ? ' ERROR=' + res.error : ''}`);
    }
  }
  results.routes.push(entry);
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 1));
}
results.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 1));
// --merge-into=<dir>: replace only the runs of the modes executed now inside an existing results.json
// (used to re-run one mode after a harness fix without repeating the whole matrix).
if (argv['merge-into']) {
  const target = path.join(argv['merge-into'], 'results.json');
  const prev = prevForMerge;
  if (!prev) { log('merge-into: no previous results.json found, nothing merged'); }
  else {
  for (const e of results.routes) {
    const pe = prev.routes.find((x) => x.surface === e.surface);
    if (!pe) { prev.routes.push(e); continue; }
    if (pe.unavailable || !pe.path) { prev.routes[prev.routes.indexOf(pe)] = e; continue; } // route became resolvable (e.g. explicit path added)
    pe.runs = pe.runs.filter((x) => !modes.has(x.mode)).concat(e.runs.filter((x) => modes.has(x.mode)));
  }
  prev.merges = [...(prev.merges || []), { at: results.finishedAt, modes: [...modes], only: only ? [...only] : null }];
  fs.writeFileSync(target, JSON.stringify(prev, null, 1));
  log('merged modes', [...modes].join(','), 'into', target);
  }
}
await browser.close();
log('done →', path.join(out, 'results.json'));
