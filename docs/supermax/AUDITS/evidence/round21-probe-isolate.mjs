import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const URL='http://127.0.0.1:3313/films/the-truman-show/study/kitchen?spoilers=MAJOR';
const init=()=>{window.__s=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput)window.__s.push({v:+e.value.toFixed(4),t:Math.round(e.startTime),src:(e.sources||[]).map(s=>({n:s.node?(s.node.tagName||'')+(s.node.id?'#'+s.node.id:'')+(typeof s.node.className==='string'&&s.node.className?'.'+s.node.className.split(' ')[0]:''):'?',from:s.previousRect?[Math.round(s.previousRect.y),Math.round(s.previousRect.height)]:null,to:s.currentRect?[Math.round(s.currentRect.y),Math.round(s.currentRect.height)]:null}))});}}).observe({type:'layout-shift',buffered:true});}catch{}};
const rows=[];
for(const cfg of [{n:'all-live'},{n:'no-fonts',block:'**/*.woff2'},{n:'no-images',block:'**/*.{png,jpg,jpeg,webp,avif}'},{n:'no-both'}]){
  const ctx=await browser.newContext({viewport:{width:390,height:900}});
  await ctx.addInitScript(init); const page=await ctx.newPage();
  if(cfg.block) await page.route(cfg.block,r=>r.abort());
  if(cfg.n==='no-both'){ await page.route('**/*.woff2',r=>r.abort()); await page.route('**/*.{png,jpg,jpeg,webp,avif}',r=>r.abort()); }
  await page.goto(URL,{waitUntil:'load'}); await page.waitForTimeout(3000);
  const r=await page.evaluate(()=>({cls:+(window.__s||[]).reduce((s,x)=>s+x.v,0).toFixed(4),n:window.__s.length,shifts:window.__s}));
  rows.push({cfg:cfg.n,...r});
  console.log(cfg.n,'cls='+r.cls,'shifts='+r.n);
  if(r.shifts[0]) console.log('   sources:', r.shifts[0].src.map(s=>s.n+' '+JSON.stringify(s.from)+'->'+JSON.stringify(s.to)).join(' | '));
  await ctx.close();
}
writeFileSync(join(outDir, "r21-block.json"),JSON.stringify(rows,null,2));
await browser.close();
