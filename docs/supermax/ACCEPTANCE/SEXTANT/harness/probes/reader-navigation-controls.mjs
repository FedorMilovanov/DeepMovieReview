// Ordinary navigation and no-JS controls. Not a physical-device or AT test.
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const results=[],errors=[];
const hashes=['#truman-article-camera-film','#film-evidence-appendix'];
try {
 for(const variant of ['baseline','candidate']) for(const js of [true,false]) for(const width of [768,1280]) for(let round=1;round<=3;round++) {
  const base=variant==='baseline'?process.env.BASELINE_URL:process.env.CANDIDATE_URL;
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce',javaScriptEnabled:js});
  const page=await context.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  const measure=()=>page.evaluate(()=>{
   const target=document.getElementById(location.hash.slice(1)),root=document.documentElement;
   const rect=target?.getBoundingClientRect(), active=document.activeElement;
   const expected=target?(parseFloat(getComputedStyle(root).scrollPaddingTop)||0)+(parseFloat(getComputedStyle(target).scrollMarginBlockStart)||0):null;
   return {hash:location.hash,y:scrollY,max:root.scrollHeight-innerHeight,viewport:{width:innerWidth,height:innerHeight},
    target:target?{tag:target.tagName,top:rect.top,bottom:rect.bottom,expected,open:target instanceof HTMLDetailsElement?target.open:null}:null,
    focus:{tag:active.tagName,id:active.id,text:(active.textContent||'').trim().slice(0,60)},fonts:document.fonts.status};
  });
  try{
   const response=await page.goto(`${base}/films/the-truman-show?spoilers=full${hashes[0]}`,{waitUntil:'load'});assert.equal(response.status(),200);
   await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(3200);const landing=await measure();assert.equal(landing.hash,hashes[0]);assert.ok(landing.target);
   await page.locator('a[href="#film-evidence-appendix"]').first().click();await page.waitForTimeout(750);const click=await measure();assert.equal(click.hash,hashes[1]);assert.ok(click.target);
   await page.goBack({waitUntil:'commit'});await page.waitForTimeout(750);const back=await measure();assert.equal(back.hash,hashes[0]);assert.ok(back.target);
   await page.goForward({waitUntil:'commit'});await page.waitForTimeout(750);const forward=await measure();assert.equal(forward.hash,hashes[1]);assert.ok(forward.target);
   assert.deepEqual(pageErrors,[]);results.push({variant,js,width,round,landing,click,back,forward,pageErrors});
  }catch(error){errors.push({variant,js,width,round,error:error.stack,pageErrors})}finally{await context.close()}
 }
}finally{await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2));}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
