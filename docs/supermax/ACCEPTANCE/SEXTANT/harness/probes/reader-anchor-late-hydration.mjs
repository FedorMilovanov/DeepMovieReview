// Cold deep link with real wheel BEFORE hydration. Browser scripts are temporarily
// delayed by Playwright routing (an explicitly synthetic network condition).
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE || '/tmp/sextant60/site/node_modules/playwright-core/index.mjs'));
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',args:['--no-sandbox']});
const results=[],errors=[];
try {
 for(const variant of (process.env.VARIANTS||'baseline,candidate').split(',')) for(const width of [768,1280]) for(let round=1;round<=3;round++){
  const base=variant==='baseline'?(process.env.BASELINE_URL||'http://127.0.0.1:4166'):(process.env.CANDIDATE_URL||'http://127.0.0.1:4165');
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  let release;const gate=new Promise(r=>release=r);let held=0;
  await context.route('**/_next/static/**/*.js*',async route=>{held++;await gate;try{await route.continue()}catch{}});
  await context.addInitScript(()=>{window.__calls=[];window.__wheels=[];const fn=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(...args){window.__calls.push({id:this.id,now:performance.now(),top:this.getBoundingClientRect().top});return fn.apply(this,args)};window.addEventListener('wheel',e=>window.__wheels.push({now:performance.now(),trusted:e.isTrusted,dy:e.deltaY}),{passive:true,capture:true});});
  const page=await context.newPage();const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  try{
   const navigation=page.goto(`${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`,{waitUntil:'commit'});const response=await navigation;assert.equal(response.status(),200);
   await page.waitForSelector('#truman-article-camera-film',{state:'attached',timeout:15000});
   await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1000);
   assert.ok(held>0,'no deferred JS requests');
   const before=await page.evaluate(()=>({y:scrollY,behavior:document.documentElement.style.scrollBehavior,ready:document.readyState,top:document.getElementById('truman-article-camera-film').getBoundingClientRect().top,calls:window.__calls}));
   await page.mouse.move(width/2,450);await page.mouse.wheel(0,600);await page.waitForTimeout(400);
   const wheel=await page.evaluate(()=>({y:scrollY,top:document.getElementById('truman-article-camera-film').getBoundingClientRect().top,events:window.__wheels,calls:window.__calls}));
   assert.ok(wheel.events.some(e=>e.trusted&&e.dy===600),'real wheel absent'); assert.ok(Math.abs(wheel.y-before.y)>50,'wheel failed to move');
   const t=wheel.events.at(-1).now;release();await page.waitForLoadState('load');await page.waitForTimeout(3500);
   const final=await page.evaluate(()=>({y:scrollY,behavior:document.documentElement.style.scrollBehavior,top:document.getElementById('truman-article-camera-film').getBoundingClientRect().top,expected:(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)+(parseFloat(getComputedStyle(document.getElementById('truman-article-camera-film')).scrollMarginBlockStart)||0),calls:window.__calls}));
   results.push({variant,width,round,held,before,wheel,final,postWheel:final.calls.filter(c=>c.now>t),pageErrors});
   assert.deepEqual(pageErrors,[]);
  }catch(e){errors.push({variant,width,round,error:e.stack})}finally{release();await context.close()}
 }
} finally {await browser.close();await writeFile(process.env.OUTPUT||'/tmp/sextant60/late.json',JSON.stringify({results,errors},null,2))}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
