// Diagnostic of observer lifetime, not a performance benchmark. A transparent
// MutationObserver wrapper counts observe/disconnect/delivery; one sentinel DOM
// mutation is injected only after the reader anchor hold has stopped.
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const results=[],errors=[];
try {
 for(const width of [390,1440]) for(const mode of ['timer','wheel','no-hash']) for(let round=1;round<=3;round++){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await context.addInitScript(()=>{
   const Original=window.MutationObserver;window.__observerTrace=[];window.__wheelTrace=[];
   class TracedObserver extends Original {
    constructor(callback){
     const row={id:window.__observerTrace.length,callback:String(callback).slice(0,300),observes:[],disconnects:0,deliveries:[],active:false};
     super((records,observer)=>{row.deliveries.push({t:performance.now(),sentinel:records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.id==='sextant-sentinel')),records:records.length});return callback.call(observer,records,observer)});
     this.__row=row;window.__observerTrace.push(row);
    }
    observe(target,options){this.__row.observes.push({t:performance.now(),target:target===document.body?'BODY':target.nodeName,options:{...options}});this.__row.active=true;return super.observe(target,options)}
    disconnect(){this.__row.disconnects++;this.__row.active=false;return super.disconnect()}
   }
   window.MutationObserver=TracedObserver;
   window.addEventListener('wheel',e=>window.__wheelTrace.push({t:performance.now(),trusted:e.isTrusted,deltaY:e.deltaY}),{capture:true,passive:true});
  });
  const page=await context.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  try {
   const hash=mode==='no-hash'?'':'#truman-article-camera-film';
   const response=await page.goto(`${process.env.BASE_URL}/films/the-truman-show?spoilers=full${hash}`,{waitUntil:'load'});assert.equal(response.status(),200);
   await page.evaluate(()=>document.fonts.ready);
   if(mode==='wheel'){
    await page.waitForFunction(()=>document.documentElement.style.scrollBehavior==='auto',null,{timeout:6000});
    await page.mouse.move(width/2,450);await page.mouse.wheel(0,450);
    await page.waitForFunction(()=>document.documentElement.style.scrollBehavior!=='auto',null,{timeout:6000});
   } else if(mode==='timer') {
    await page.waitForFunction(()=>document.documentElement.style.scrollBehavior==='auto',null,{timeout:6000});
    await page.waitForFunction(()=>document.documentElement.style.scrollBehavior!=='auto',null,{timeout:10000});
   } else await page.waitForTimeout(3200);
   const before=await page.evaluate(()=>({behavior:document.documentElement.style.scrollBehavior,observers:structuredClone(window.__observerTrace),wheel:window.__wheelTrace}));
   if(mode==='wheel')assert.ok(before.wheel.some(x=>x.trusted&&x.deltaY===450),'trusted wheel not observed');
   await page.evaluate(()=>{const e=document.createElement('div');e.id='sextant-sentinel';document.querySelector('main').append(e);e.remove()});
   await page.waitForTimeout(200);
   const after=await page.evaluate(()=>({behavior:document.documentElement.style.scrollBehavior,observers:structuredClone(window.__observerTrace),wheel:window.__wheelTrace}));
   assert.deepEqual(pageErrors,[]);
   results.push({width,mode,round,before,after,pageErrors});
  }catch(e){errors.push({width,mode,round,error:e.stack})}finally{await context.close()}
 }
} finally {await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2));}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
