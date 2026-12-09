// LUMEN e47e0341 — how many anchor targets land under the sticky header, per window size, on one build.
// Every visible element with an id inside <main> is sent to the top of the viewport the way a deep link does it
// (the fragment is set on the loaded page, scrollY reset to 0 first), the landing is awaited until it stops moving,
// and the top of the target's first text line is compared with the bottom of the header. A sample is then repeated
// with real cold loads (`…#id` in a new page) to show that the two agree.
//
// Same prerequisites as lumen-entry-focus-order.mjs (Chromium from @sparticuz/chromium + puppeteer-core):
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3219 LABEL=unpatched node lumen-short-window-anchors.mjs
// WINDOWS=1024x400,1280x420 (default 390x844,1024x400,1280x420,1440x900) · LEVEL=full|none|minor… (default full)
// OUT=/tmp/anchors.json keeps every row. VALIDATE=8 sets the size of the cold-load sample.
// BASE must point at a running `next start` of the checkout under test.
// Read-only: opens pages, sets the fragment, reads the DOM.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3219";
const LABEL = process.env.LABEL ?? "";
const LEVEL = process.env.LEVEL ?? "full";
const ROUTE = `/films/the-truman-show${LEVEL === "none" ? "" : `?spoilers=${LEVEL}`}`;
const WINDOWS = (process.env.WINDOWS ?? "390x844,1024x400,1280x420,1440x900").split(",").map(s => s.split("x").map(Number));
const VALIDATE = Number(process.env.VALIDATE ?? 8);
const OUT = process.env.OUT ?? "";
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
console.log("browser:", await browser.version());

const measure = (page, id) => page.evaluate(id => {
  const el = document.getElementById(id);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  const hd = document.querySelector("header.siteHeader").getBoundingClientRect();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let glyphTop = Infinity;
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (!t.textContent.trim()) continue;
    const rg = document.createRange();
    rg.selectNodeContents(t);
    for (const q of rg.getClientRects()) if (q.height > 0 && q.top < glyphTop) glyphTop = q.top;
  }
  const g = Number.isFinite(glyphTop) ? Math.round(glyphTop) : null;
  return {
    tag: el.tagName.toLowerCase(), box: Math.round(rect.top), hd: Math.round(hd.bottom), glyph: g,
    boxClr: Math.round(rect.top - hd.bottom), glyphClr: g == null ? null : Math.round(g - hd.bottom),
    scrollMarginTop: getComputedStyle(el).scrollMarginTop, scrollY: Math.round(scrollY),
    maxScroll: Math.round(document.documentElement.scrollHeight - innerHeight),
    inArticleShell: !!el.closest(".articleShell"),
    htmlScrollPaddingTop: getComputedStyle(document.documentElement).scrollPaddingTop,
  };
}, id);

async function settle(page, id) {
  let last = null, stable = 0;
  for (let i = 0; i < 25 && stable < 3; i++) {
    await wait(100);
    const t = await page.evaluate(id => { const e = document.getElementById(id); return e ? Math.round(e.getBoundingClientRect().top) : null; }, id);
    stable = t === last ? stable + 1 : 0;
    last = t;
  }
}

async function open(route, w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  await page.goto(BASE + route, { waitUntil: "networkidle2", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await wait(1200);
  return page;
}

const seed = await open(ROUTE, 1440, 900);
const ids = await seed.evaluate(() => [...document.querySelectorAll("main [id]")]
  .filter(e => !["title", "desc"].includes(e.tagName.toLowerCase()))
  .filter(e => e.checkVisibility() && e.getBoundingClientRect().height > 0)
  .map(e => e.id));
await seed.close();
console.log(`[${LABEL}] ${ROUTE}: ${ids.length} visible targets with an id inside <main>`);

const all = {};
for (const [w, h] of WINDOWS) {
  const page = await open(ROUTE, w, h);
  const rows = [];
  for (const id of ids) {
    await page.evaluate(id => { window.scrollTo(0, 0); location.hash = "#" + encodeURIComponent(id); }, id);
    await settle(page, id);
    const r = await measure(page, id);
    if (r) rows.push({ id, ...r });
  }
  await page.close();

  const text = rows.filter(r => r.glyphClr != null);
  const bad = text.filter(r => r.glyphClr < 0).sort((a, b) => a.glyphClr - b.glyphClr);
  const sample = [...new Set([
    "spoiler-title", "truman-mod-sources", "truman-article-method", "film-evidence-appendix",
    ...bad.slice(0, Math.max(0, VALIDATE - 4)).map(r => r.id),
    ...text.filter(r => r.glyphClr >= 12).slice(0, 2).map(r => r.id),
  ])].filter(id => ids.includes(id)).slice(0, VALIDATE + 2);
  const cold = [];
  for (const id of sample) {
    const p = await open(`${ROUTE}#${encodeURIComponent(id)}`, w, h);
    await settle(p, id);
    const r = await measure(p, id);
    const inPage = rows.find(x => x.id === id);
    cold.push({ id, sweep: inPage ? inPage.glyphClr : null, cold: r ? r.glyphClr : null });
    await p.close();
  }

  const summary = {
    window: `${w}x${h}`, targets: rows.length, measured: text.length,
    overlapping: bad.length, thin: text.filter(r => r.glyphClr >= 0 && r.glyphClr < 12).length,
    boxOverlapping: rows.filter(r => r.boxClr < 0).length,
    inArticleShell: rows.filter(r => r.inArticleShell).length,
    inArticleShellOverlapping: bad.filter(r => r.inArticleShell).length,
    headerBottom: rows[0]?.hd, htmlScrollPaddingTop: rows[0]?.htmlScrollPaddingTop,
    margins: Object.entries(bad.reduce((m, r) => { m[r.scrollMarginTop] = (m[r.scrollMarginTop] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]),
  };
  all[summary.window] = { summary, rows };
  console.log(`\n[${LABEL}] ${w}x${h}: ${JSON.stringify(summary)}`);
  console.log(`  worst: ${bad.slice(0, 12).map(r => `${r.id} <${r.tag}> box ${r.box} glyph ${r.glyph} clr ${r.glyphClr} margin ${r.scrollMarginTop}`).join(" | ")}`);
  console.log(`  cold-load check (clearance, sweep/cold): ${cold.map(c => `${c.id} ${c.sweep}/${c.cold}`).join(" | ")}`);
  if (bad.length) console.log(`  overlapping ids (${bad.length}): ${bad.map(r => r.id).slice(0, 140).join(", ")}`);
}
if (OUT) writeFileSync(OUT, JSON.stringify({ label: LABEL, base: BASE, route: ROUTE, ids, windows: all }, null, 1));
await browser.close();
