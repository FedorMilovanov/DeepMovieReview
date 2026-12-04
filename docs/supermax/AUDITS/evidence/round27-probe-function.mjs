import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const out={};
// no-JS: placeholder must explain, description must exist, list must be full
{
  const ctx=await browser.newContext({viewport:{width:390,height:900},javaScriptEnabled:false});
  const p=await ctx.newPage();
  await p.goto('http://127.0.0.1:3717/films',{waitUntil:'load'});
  out.noJsFilms=await p.evaluate(()=>{
    const i=document.getElementById('film-filter'); const d=document.getElementById('film-filter-unavailable');
    return {disabled:i.disabled, placeholder:i.placeholder, describedby:i.getAttribute('aria-describedby'),
      descText:d?d.textContent.trim():null, descHeight:d?Math.round(d.getBoundingClientRect().height):null,
      rows:document.querySelectorAll('.filmRow').length, count:document.querySelector('.filmFilterCount')?.textContent.trim()};
  });
  console.log('NO-JS /films:',JSON.stringify(out.noJsFilms));
  await p.screenshot({path:'/tmp/r27-films-nojs.png'});
  await ctx.close();
}
// JS: search filters, placeholder swaps, no notice in flow
{
  const ctx=await browser.newContext({viewport:{width:390,height:900}});
  const p=await ctx.newPage();
  await p.goto('http://127.0.0.1:3717/films',{waitUntil:'load'});
  await p.waitForTimeout(1200);
  const before=await p.evaluate(()=>({rows:document.querySelectorAll('.filmRow').length,ph:document.getElementById('film-filter').placeholder,notice:!!document.getElementById('film-filter-unavailable')}));
  await p.fill('#film-filter','Труман');
  await p.waitForTimeout(300);
  const after=await p.evaluate(()=>({rows:document.querySelectorAll('.filmRow').length,count:document.querySelector('.filmFilterCount')?.textContent.trim()}));
  await p.fill('#film-filter','несуществующий');
  await p.waitForTimeout(300);
  const none=await p.evaluate(()=>({rows:document.querySelectorAll('.filmRow').length,empty:!!document.querySelector('.fixtureNotice')}));
  out.search={before,after,none};
  console.log('SEARCH:',JSON.stringify(out.search));
  await ctx.close();
}
// comparison: controls work, description hidden pre-hydration
{
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const p=await ctx.newPage();
  await p.goto('http://127.0.0.1:3717/films/the-truman-show?spoilers=full',{waitUntil:'load'});
  await p.waitForTimeout(1600);
  const initial=await p.evaluate(()=>({status:document.querySelector('.comparisonStatus')?.textContent.trim(),
    disabled:[...document.querySelectorAll('.comparisonControls input')].every(i=>i.disabled),
    notice:!!document.getElementById('truman-comparison-controls-unavailable')}));
  await p.locator('.comparisonControls button').click();
  await p.waitForTimeout(400);
  const swapped=await p.evaluate(()=>document.querySelector('.comparisonStatus')?.textContent.trim());
  out.comparison={initial,swapped};
  console.log('COMPARISON:',JSON.stringify(out.comparison));
  await ctx.close();
}
writeFileSync(join(outDir, "r27-function.json"),JSON.stringify(out,null,2));
await browser.close();
