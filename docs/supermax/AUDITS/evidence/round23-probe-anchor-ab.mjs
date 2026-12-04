import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const BASE = 'http://127.0.0.1:3313';
const FILM = '/films/the-truman-show?spoilers=major';
const ARTICLE = '/films/the-truman-show/article?spoilers=full';

// What a real fix would install: re-assert the hash target for ANY target after layout settles,
// reveal closed ancestor disclosures, and stop on the first user input.
const FIX = `<script>(()=>{const h=location.hash;if(!h)return;let id;try{id=decodeURIComponent(h.slice(1))}catch{return}
let active=true,ro=null;const off=()=>{active=false;if(ro)ro.disconnect()};
const settle=()=>{if(!active||location.hash!==h)return;const el=document.getElementById(id);if(!el)return;
let d=el.closest('details');while(d){d.open=true;d=d.parentElement?d.parentElement.closest('details'):null}
const r=el.getBoundingClientRect();if(r.top<0||r.top>window.innerHeight*0.6){el.scrollIntoView({block:'start',behavior:'instant'})}};
['wheel','touchstart','pointerdown','keydown'].forEach(e=>addEventListener(e,off,{capture:true,passive:true,once:true}));
const start=()=>{document.fonts.ready.then(()=>{requestAnimationFrame(()=>requestAnimationFrame(settle));
ro=new ResizeObserver(()=>settle());ro.observe(document.body);setTimeout(off,1800)})};
if(document.readyState==='complete')start();else addEventListener('load',start,{once:true});})();</script>`;

const targets = [
  { route: FILM, id: 'evidence-truman-ev-cocoa-subtitles' },
  { route: FILM, id: 'evidence-truman-ev-meryl-held' },
  { route: FILM, id: 'truman-article-bonds-marriage' },
  { route: FILM, id: 'truman-article-bonds' },
  { route: ARTICLE, id: 'truman-article-bonds-marriage' },
  { route: ARTICLE, id: 'truman-article-camera-show' },
];

const run = async (t, width, variant) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  await page.route('**/films/the-truman-show*', async route => {
    const res = await route.fetch();
    let html = await res.text();
    if (variant === 'anchor-fix') html = html.replace('</head>', FIX + '</head>');
    if (variant === 'no-smooth') html = html.replace('</head>', '<style>html{scroll-behavior:auto !important}</style></head>');
    await route.fulfill({ response: res, body: html, headers: { ...res.headers(), 'content-type': 'text/html; charset=utf-8' } });
  });
  const row = { route: t.route.includes('/article') ? 'article' : 'film', id: t.id, width, variant };
  try {
    await page.goto(BASE + t.route + '#' + t.id, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(2600);
    Object.assign(row, await page.evaluate(id => {
      const el = document.getElementById(id);
      if (!el) return { exists: false };
      const r = el.getBoundingClientRect();
      const det = el.closest('details');
      return { exists: true, top: Math.round(r.top), bottom: Math.round(r.bottom),
        inView: r.top < window.innerHeight && r.bottom > 0,
        comfortablyInView: r.top >= 0 && r.top < window.innerHeight * 0.6,
        closedAncestor: det ? !det.open : false, scrollY: Math.round(window.scrollY) };
    }, t.id));
    row.ok = true;
  } catch (e) { row.ok = false; row.error = e.message.split('\n')[0]; }
  await ctx.close();
  return row;
};

const rows = [];
for (const width of [1440, 390]) {
  for (const variant of ['baseline', 'no-smooth', 'anchor-fix']) {
    let landed = 0, total = 0;
    for (const t of targets) {
      const r = await run(t, width, variant); rows.push(r); total++;
      if (r.comfortablyInView) landed++;
      console.log(`${width} ${variant.padEnd(10)} ${r.route}/${r.id.slice(0, 34).padEnd(34)} top=${String(r.top).padStart(6)} inView=${r.inView} comfortable=${r.comfortablyInView}`);
    }
    console.log(`  ==> ${width} ${variant}: comfortably landed ${landed}/${total}`);
  }
}
writeFileSync(join(outDir, "r23-anchor-ab.json"), JSON.stringify(rows, null, 2));
await browser.close();
console.log('DONE rows=' + rows.length);
