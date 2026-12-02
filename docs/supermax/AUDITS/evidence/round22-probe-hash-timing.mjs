import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const browser=await pw.launch({executablePath:await chromium.executablePath(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:{width:1440,height:900}});
const p=await ctx.newPage();
const id='evidence-truman-ev-cocoa-subtitles';
await p.goto('http://127.0.0.1:3313/films/the-truman-show?spoilers=major#'+id,{waitUntil:'commit'});
const samples=[];
for(const t of [300,700,1200,2000,3000]){
  await p.waitForTimeout(t-(samples.length?[300,700,1200,2000,3000][samples.length-1]:0));
  const s=await p.evaluate(id=>{const e=document.getElementById(id);if(!e)return{t:Date.now(),missing:true};
    const r=e.getBoundingClientRect();const cs=getComputedStyle(e);const html=getComputedStyle(document.documentElement);
    let abs=0,n=e;while(n){abs+=n.offsetTop||0;n=n.offsetParent;}
    return{top:Math.round(r.top),scrollY:Math.round(window.scrollY),absOffset:Math.round(abs),docH:Math.round(document.body.scrollHeight),
      scrollMarginTop:cs.scrollMarginTop,htmlScrollPadding:html.scrollPaddingTop,htmlScrollBehavior:html.scrollBehavior};},id);
  samples.push({at:t,...s}); console.log(t+'ms',JSON.stringify(s));
}
writeFileSync(join(outDir, "r22-hash-timing.json"),JSON.stringify(samples,null,2));
await browser.close();
