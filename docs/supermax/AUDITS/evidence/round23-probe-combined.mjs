import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const FIX = `<script>(()=>{const h=location.hash;if(!h)return;let id;try{id=decodeURIComponent(h.slice(1))}catch{return}
let active=true,ro=null;const off=()=>{active=false;if(ro)ro.disconnect()};
const settle=()=>{if(!active||location.hash!==h)return;const el=document.getElementById(id);if(!el)return;
let d=el.closest('details');while(d){d.open=true;d=d.parentElement?d.parentElement.closest('details'):null}
const r=el.getBoundingClientRect();if(r.top<0||r.top>window.innerHeight*0.6){el.scrollIntoView({block:'start',behavior:'instant'})}};
['wheel','touchstart','pointerdown','keydown'].forEach(e=>addEventListener(e,off,{capture:true,passive:true,once:true}));
const start=()=>{document.fonts.ready.then(()=>{requestAnimationFrame(()=>requestAnimationFrame(settle));
ro=new ResizeObserver(()=>settle());ro.observe(document.body);setTimeout(off,1800)})};
if(document.readyState==='complete')start();else addEventListener('load',start,{once:true});})();</script>`;
const browser=await pw.launch({executablePath:await chromium.executablePath(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const BASE='http://127.0.0.1:3313', FILM='/films/the-truman-show?spoilers=major';
const warm=await browser.newPage({viewport:{width:390,height:900}}); const fonts=new Set();
warm.on('response',r=>{if(/\.woff2?(\?|$)/.test(r.url()))fonts.add(r.url());});
await warm.goto(BASE+FILM,{waitUntil:'load'}); await warm.waitForTimeout(2500); await warm.close();
const pre=[...fonts].map(u=>`<link rel="preload" href="${u}" as="font" type="font/woff2" crossorigin="anonymous">`).join('');
const init=()=>{window.__s=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput)window.__s.push(+e.value.toFixed(4));}}).observe({type:'layout-shift',buffered:true});}catch{}};
const rows=[];
for(const width of [390,1440]){
  for(const variant of ['baseline','preload','preload+fix']){
    for(const id of ['evidence-truman-ev-cocoa-subtitles','truman-article-bonds']){
      const ctx=await browser.newContext({viewport:{width,height:900}}); await ctx.addInitScript(init);
      const p=await ctx.newPage();
      await p.route('**/films/the-truman-show*',async route=>{const res=await route.fetch();let h=await res.text();
        if(variant.includes('preload')) h=h.replace('<head>','<head>'+pre);
        if(variant.includes('fix')) h=h.replace('</head>',FIX+'</head>');
        await route.fulfill({response:res,body:h,headers:{...res.headers(),'content-type':'text/html; charset=utf-8'}});});
      await p.goto(BASE+FILM+'#'+id,{waitUntil:'load'}); await p.waitForTimeout(2600);
      const r=await p.evaluate(id=>{const e=document.getElementById(id);const b=e?e.getBoundingClientRect():null;
        return {cls:+(window.__s||[]).reduce((s,x)=>s+x,0).toFixed(4),top:b?Math.round(b.top):null,
          comfortable:b?(b.top>=0&&b.top<window.innerHeight*0.6):false};},id);
      rows.push({width,variant,id,...r});
      console.log(`${width} ${variant.padEnd(12)} ${id.slice(0,32).padEnd(32)} cls=${r.cls} top=${String(r.top).padStart(6)} comfortable=${r.comfortable}`);
      await ctx.close();
    }
  }
}
writeFileSync(join(outDir, "r23-combined.json"),JSON.stringify(rows,null,2));
await browser.close();
