import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const BASE='http://127.0.0.1:3313';
const ctx=await browser.newContext({viewport:{width:1440,height:900}});
const page=await ctx.newPage();
await page.goto(BASE+'/films/the-truman-show/study/kitchen?spoilers=FULL',{waitUntil:'load'}); await page.waitForTimeout(2200);
const hrefs=new Set();
const grab=async()=>{ const hs=await page.evaluate(()=>[...(document.querySelector('main')||document.body).querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))); hs.forEach(h=>{ if(h&&h.includes('#')) hrefs.add(h); }); };
await grab();
const count=(await page.$$('main button')).length;
for(let i=0;i<count;i++){
  for(let j=0;j<count;j++){
    try{ const bs=await page.$$('main button'); if(bs[i]) { await bs[i].click({timeout:1200}); await page.waitForTimeout(180);} const bs2=await page.$$('main button'); if(bs2[j]) { await bs2[j].click({timeout:1200}); await page.waitForTimeout(180);} await grab(); }catch{}
  }
}
const list=[...hrefs];
console.log('UNIQUE ANCHOR LINKS ACROSS ALL STATES:',list.length);
list.forEach(h=>console.log('  '+h));
const checks=[];
for(const href of list){
  const [path,hash]=href.split('#');
  const p=await ctx.newPage();
  try{ const r=await p.goto(BASE+path,{waitUntil:'load',timeout:30000}); await p.waitForTimeout(1800);
    const exists=await p.evaluate(id=>!!document.getElementById(id),hash);
    const text=await p.evaluate(id=>{const e=document.getElementById(id);return e?(e.innerText||'').slice(0,80):null;},hash);
    checks.push({href,status:r?.status(),anchor:hash,exists,text});
  }catch(e){checks.push({href,error:e.message.split('\n')[0]});}
  await p.close();
}
console.log('ANCHOR CHECKS:'); checks.forEach(c=>console.log('  '+JSON.stringify(c)));
writeFileSync(join(outDir, "r22-links.json"),JSON.stringify({links:list,checks},null,2));
await browser.close();
