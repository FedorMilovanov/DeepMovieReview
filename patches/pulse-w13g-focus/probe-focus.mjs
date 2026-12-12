import { chromium } from 'playwright-core';
const BASE=process.env.BASE_URL??'http://127.0.0.1:4200';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN??'/tmp/chromium',args:['--no-sandbox']});
const read = p=>p.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e),r=e.getBoundingClientRect();return {active:`${e.tagName}#${e.id}`,hash:location.hash,focusVisible:e.matches(':focus-visible'),outline:s.outline,marker:e.getAttribute('data-scripted-focus'),markers:document.querySelectorAll('[data-scripted-focus]').length,rect:{top:r.top,bottom:r.bottom},viewport:innerHeight};});
const results=[];
for (const mode of ['direct','cta-mouse','cta-keyboard','outline-mouse','outline-keyboard','outline-keyboard-forced']) {
 const p=await b.newPage({viewport:{width:390,height:844},forcedColors:mode.endsWith('forced')?'active':'none'});
 try {
  const minor=mode.startsWith('outline');
  await p.goto(`${BASE}/films/the-truman-show${minor?'?spoilers=minor':''}${mode==='direct'?'?spoilers=minor#truman-article-machine':''}`,{waitUntil:'networkidle'});
  if(mode.startsWith('cta')) {const link=p.locator('a[href*="truman-article-machine"]').filter({hasText:'Открыть следующую часть'}); if(mode==='cta-mouse') await link.click(); else {await link.focus();await p.keyboard.press('Enter');} await p.waitForURL('**/*spoilers=minor#truman-article-machine');}
  if(minor){const trigger=p.locator('.readingOutlineTrigger'); if(mode==='outline-mouse')await trigger.click(); else {await trigger.focus();await p.keyboard.press('Enter');} const link=p.locator('#reading-outline-panel a[href="#truman-article-machine"]'); if(mode==='outline-mouse') await link.click(); else {await link.focus();await p.keyboard.press('Enter');} await p.waitForURL('**/*#truman-article-machine');}
  await p.waitForTimeout(3000);
  const landing=await read(p);
  await p.keyboard.press('Tab');await p.waitForTimeout(150); const next=await read(p);
  results.push({mode,landing,next});
 } catch(e){results.push({mode,error:String(e)});} finally {await p.close();}
}
console.log(JSON.stringify({base:BASE,chromium:b.version(),results},null,2));await b.close();
