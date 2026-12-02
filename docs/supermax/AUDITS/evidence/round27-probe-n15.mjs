import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const out=[];
for (const width of [390,1440]) {
  const ctx = await browser.newContext({ viewport:{width,height:900} });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:3717/films',{waitUntil:'commit'});
  const samples=[];
  for (let i=0;i<10;i++){
    const s=await p.evaluate(()=>{
      const n=document.getElementById('film-filter-unavailable');
      const f=document.querySelector('.filmFilter');
      const l=document.querySelector('.filmList');
      const c=document.querySelector('.filmFilterCount');
      const inp=document.getElementById('film-filter');
      return {t:Math.round(performance.now()),
        notice:n?Math.round(n.getBoundingClientRect().height):null,
        filter:f?Math.round(f.getBoundingClientRect().height):null,
        listAbs:l?Math.round(l.getBoundingClientRect().top+window.scrollY):null,
        countAbs:c?Math.round(c.getBoundingClientRect().top+window.scrollY):null,
        disabled:inp?inp.disabled:null};
    }).catch(()=>null);
    if(s)samples.push(s);
    await p.waitForTimeout(90);
  }
  out.push({width,samples});
  console.log(`--- ${width} ---`);
  let prev=null;
  for(const s of samples){ const ch=prev?Object.keys(s).filter(k=>k!=='t'&&s[k]!==prev[k]).map(k=>`${k}:${prev[k]}->${s[k]}`):['(first)'];
    console.log(`t=${String(s.t).padStart(4)} notice=${s.notice} filter=${s.filter} listAbs=${s.listAbs} disabled=${s.disabled} ${ch.join(' ')}`); prev=s; }
  await ctx.close();
}
writeFileSync(join(outDir, "r27-films.json"),JSON.stringify(out,null,2));
await browser.close();
