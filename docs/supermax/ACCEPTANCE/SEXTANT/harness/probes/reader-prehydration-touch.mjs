// Cold deep link: automated CDP touch swipe before or after hydration. Chromium
// mobile emulation only: not a physical touchscreen or Safari/iOS test.
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const results=[],errors=[];
try {
 for(const variant of (process.env.VARIANTS||'baseline,candidate').split(',')) for(const width of [390,768]) for(const phase of ['before-hydration','after-hydration']) for(let round=1;round<=Number(process.env.ROUNDS||3);round++){
  const base=variant==='baseline'?process.env.BASELINE_URL:process.env.CANDIDATE_URL;
  const height=width===390?844:1024;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  let release;const gate=new Promise(r=>release=r);let held=0;
  await context.route('**/_next/static/**/*.js*',async route=>{held++;await gate;try{await route.continue()}catch{}});
  await context.addInitScript(()=>{
   window.__calls=[];window.__touch=[];const original=Element.prototype.scrollIntoView;
   Element.prototype.scrollIntoView=function(...args){window.__calls.push({id:this.id,t:performance.now(),top:this.getBoundingClientRect().top});return original.apply(this,args)};
   for(const type of ['pointerdown','touchstart','touchmove','touchend']) window.addEventListener(type,e=>window.__touch.push({type,trusted:e.isTrusted,t:performance.now(),y:scrollY}),{capture:true,passive:true});
  });
  const page=await context.newPage();const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  const measure=()=>page.evaluate(()=>({y:scrollY,top:document.getElementById('truman-article-camera-film').getBoundingClientRect().top,behavior:document.documentElement.style.scrollBehavior,calls:window.__calls,touch:window.__touch}));
  try {
   const response=await page.goto(`${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`,{waitUntil:'commit'});assert.equal(response.status(),200);
   await page.waitForSelector('#truman-article-camera-film',{state:'attached'});await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(700);assert.ok(held>0);
   if(phase==='after-hydration'){release();await page.waitForLoadState('load');await page.waitForTimeout(350);}
   const before=await measure(), cdp=await context.newCDPSession(page);const x=Math.floor(width/2),start=Math.floor(height*0.77),end=Math.floor(height*0.34);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:start,id:1}]});
   for(let i=1;i<=8;i++){await page.waitForTimeout(45);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(start+(end-start)*i/8),id:1}]});}
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(700);
   const swipe=await measure();assert.ok(swipe.touch.some(e=>e.type==='touchstart'&&e.trusted),'trusted touchstart absent');assert.ok(swipe.touch.some(e=>e.type==='pointerdown'&&e.trusted),'trusted pointerdown absent');assert.ok(Math.abs(swipe.y-before.y)>50,'swipe did not scroll');
   const inputTime=swipe.touch.find(e=>e.type==='touchstart').t;
   if(phase==='before-hydration')release();await page.waitForLoadState('load');await page.waitForTimeout(3200);
   const final=await measure();assert.deepEqual(pageErrors,[]);
   results.push({variant,width,height,phase,round,held,before,swipe,final,postInputScrollCalls:final.calls.filter(c=>c.t>inputTime),pageErrors});
  }catch(e){errors.push({variant,width,phase,round,error:e.stack})}finally{release();await context.close()}
 }
}finally{await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2));}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
