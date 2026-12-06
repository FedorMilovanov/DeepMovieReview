// Compare real pre-hydration PageDown and Tab on two production builds.
// Delay only Next JS requests; delegate all focus/scroll methods to the browser.
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const results=[],errors=[];
try {
 for(const variant of (process.env.VARIANTS||'baseline,candidate').split(',')) for(const width of [768,1280]) for(const mode of ['PageDown','Tab']) for(let round=1;round<=Number(process.env.ROUNDS||3);round++){
  const base=variant==='baseline'?process.env.BASELINE_URL:process.env.CANDIDATE_URL;
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  let release;const gate=new Promise(r=>release=r);let held=0;
  await context.route('**/_next/static/**/*.js*',async route=>{held++;await gate;try{await route.continue()}catch{}});
  await context.addInitScript(()=>{
   window.__calls=[];window.__keys=[];window.__focus=[];window.__focusCalls=[];
   const scroll=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(...args){window.__calls.push({id:this.id,t:performance.now(),top:this.getBoundingClientRect().top});return scroll.apply(this,args)};
   const focus=HTMLElement.prototype.focus;HTMLElement.prototype.focus=function(...args){window.__focusCalls.push({id:this.id,tag:this.tagName,t:performance.now(),args});return focus.apply(this,args)};
   window.addEventListener('keydown',e=>window.__keys.push({key:e.key,trusted:e.isTrusted,t:performance.now()}),{capture:true});
   window.addEventListener('focusin',e=>window.__focus.push({id:e.target.id,tag:e.target.tagName,href:e.target.getAttribute('href'),t:performance.now(),trusted:e.isTrusted}),{capture:true});
  });
  const page=await context.newPage();const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  const measure=()=>page.evaluate(()=>({y:scrollY,top:document.getElementById('truman-article-camera-film').getBoundingClientRect().top,active:{tag:document.activeElement.tagName,id:document.activeElement.id,href:document.activeElement.getAttribute('href'),text:document.activeElement.textContent.trim().slice(0,100)},calls:window.__calls,keys:window.__keys,focus:window.__focus,focusCalls:window.__focusCalls}));
  try {
   const response=await page.goto(`${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`,{waitUntil:'commit'});assert.equal(response.status(),200);
   await page.waitForSelector('#truman-article-camera-film',{state:'attached'});await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1000);assert.ok(held>0);
   const before=await measure();await page.keyboard.press(mode);await page.waitForTimeout(500);const key=await measure();
   assert.ok(key.keys.some(e=>e.key===mode&&e.trusted),'trusted key absent');
   if(mode==='PageDown')assert.ok(Math.abs(key.y-before.y)>40,'keyboard did not scroll');
   if(mode==='Tab')assert.ok(!['BODY','HTML'].includes(key.active.tag),'Tab did not reach a focusable element');
   const keyTime=key.keys.at(-1).t;release();await page.waitForLoadState('load');await page.waitForTimeout(3200);
   const final=await measure();assert.deepEqual(pageErrors,[]);
   results.push({variant,width,mode,round,held,before,key,final,postKeyScrollCalls:final.calls.filter(c=>c.t>keyTime),postKeyFocus:final.focus.filter(c=>c.t>keyTime),pageErrors});
  } catch(e){errors.push({variant,width,mode,round,error:e.stack})} finally {release();await context.close()}
 }
}finally{await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2));}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
