// Observe no-fragment root scroll-behavior and CSS-governed scroll on real builds.
import {pathToFileURL} from 'node:url';import {writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});const results=[],errors=[];
try{for(const variant of ['baseline','candidate']) for(const width of [390,1280]) for(const mode of ['default','reduced','no-js']) for(let round=1;round<=3;round++){
 const base=variant==='baseline'?process.env.BASELINE_URL:process.env.CANDIDATE_URL;
 const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:mode==='reduced'?'reduce':'no-preference',javaScriptEnabled:mode!=='no-js'});
 const page=await context.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
 try{
  const response=await page.goto(`${base}/`,{waitUntil:'load'});assert.equal(response.status(),200);await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(700);
  const before=await page.evaluate(()=>({hash:location.hash,inline:document.documentElement.style.scrollBehavior,computed:getComputedStyle(document.documentElement).scrollBehavior,y:scrollY,max:document.documentElement.scrollHeight-innerHeight}));
  assert.equal(before.hash,'');assert.ok(before.max>=1000,'page must allow 1000px scroll');
  // behavior:auto intentionally delegates to computed CSS scroll-behavior.
  const started=await page.evaluate(()=>{const t=performance.now();scrollTo({top:1000,behavior:'auto'});return t});
  const sample=()=>page.evaluate(t=>({elapsed:performance.now()-t,y:scrollY}),started);
  const samples=[await sample()];for(const ms of [100,800]){await page.waitForTimeout(ms);samples.push(await sample())}
  const after=await page.evaluate(()=>({inline:document.documentElement.style.scrollBehavior,computed:getComputedStyle(document.documentElement).scrollBehavior,y:scrollY}));
  assert.deepEqual(pageErrors,[]);results.push({variant,width,mode,round,before,samples,after,pageErrors});
 }catch(error){errors.push({variant,width,mode,round,error:error.stack,pageErrors})}finally{await context.close()}
}}finally{await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2))}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
