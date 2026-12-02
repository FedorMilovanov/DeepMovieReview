import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const OPEN='<nav class="sectionShell articleOutline" aria-label="Разделы статьи без JavaScript">';
const browser=await pw.launch({executablePath:await chromium.executablePath(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const init=()=>{window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value;}).observe({type:'layout-shift',buffered:true});}catch{}};
const run=async(width,variant,js=true)=>{
  const ctx=await browser.newContext({viewport:{width,height:900},javaScriptEnabled:js});
  await ctx.addInitScript(init); const p=await ctx.newPage();
  let matched=0,err=null,seen=0;
  p.on('pageerror',e=>{err=e.message.slice(0,80);});
  await p.route('**/films/the-truman-show*',async route=>{
    try{
      const res=await route.fetch(); let html=await res.text(); seen++;
      if(variant!=='baseline'){
        const i=html.indexOf(OPEN);
        if(i>=0){ const end=html.indexOf('</nav>',i);
          if(end>0){ const block=html.slice(i,end+6); matched++;
            html = variant==='noscript' ? html.slice(0,i)+'<noscript>'+block+'</noscript>'+html.slice(end+6) : html.slice(0,i)+html.slice(end+6); } }
      }
      await route.fulfill({status:res.status(),body:html,headers:{...res.headers(),'content-type':'text/html; charset=utf-8'}});
    }catch(e){ err='handler:'+e.message.slice(0,90); await route.continue().catch(()=>{}); }
  });
  const row={width,variant,js};
  try{
    await p.goto('http://127.0.0.1:3313/films/the-truman-show?spoilers=major#truman-article-bonds',{waitUntil:'load',timeout:45000});
    await p.waitForTimeout(2800);
    Object.assign(row,await p.evaluate(()=>{const e=document.getElementById('truman-article-bonds');const r=e?e.getBoundingClientRect():null;
      const na=document.querySelector('article.articleShell nav.articleOutline');
      return {cls:+(window.__cls||0).toFixed(4),top:r?Math.round(r.top):null,
        outlineInArticle:na?Math.round(na.getBoundingClientRect().height):null,
        words:((document.querySelector('main')||document.body).innerText.match(/[A-Za-zА-Яа-яЁё0-9]+/g)||[]).length};}));
  }catch(e){row.error=e.message.split('\n')[0];}
  Object.assign(row,{matched,seen,err});
  await ctx.close(); return row;
};
const rows=[];
for(const [w,v] of [[390,'baseline'],[390,'noscript'],[390,'noscript'],[390,'strip'],[1440,'baseline'],[1440,'noscript']]){
  const r=await run(w,v); rows.push(r);
  console.log(`${w} ${v.padEnd(9)} seen=${r.seen} matched=${r.matched} cls=${r.cls} top=${r.top} outlineInArticle=${r.outlineInArticle} words=${r.words} err=${r.err}`);
}
const nojs=await run(390,'noscript',false); rows.push(nojs);
console.log(`NO-JS noscript seen=${nojs.seen} matched=${nojs.matched} outlineInArticle=${nojs.outlineInArticle} words=${nojs.words}`);
writeFileSync(join(outDir, "r25-fix3.json"),JSON.stringify(rows,null,2));
await browser.close();
