// Controlled full-branch A/B on actual production responses. No product code edits.
import {pathToFileURL} from 'node:url';import {writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const results=[],errors=[];const urls={baseline:process.env.BASELINE_URL,candidate:process.env.CANDIDATE_URL};
try{
 if(process.env.ONLY!=='keyboard') for(const variant of ['baseline','candidate']) for(const width of [768,1280]) for(const target of ['truman-article-craft-windows','truman-article-corrections']) for(const js of [true,false]) for(let round=1;round<=Number(process.env.ROUNDS||2);round++){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',javaScriptEnabled:js});const page=await context.newPage();page.setDefaultTimeout(8000);page.setDefaultNavigationTimeout(20000);const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  try{
   const response=await page.goto(`${urls[variant]}/films/the-truman-show?spoilers=full#${target}`,{waitUntil:'load'});assert.equal(response.status(),200);await page.waitForTimeout(3000);
   const state=await page.evaluate(id=>{const e=document.getElementById(id);if(!e)throw Error('target missing');const r=e.getBoundingClientRect();return {hash:location.hash,tag:e.tagName,open:e.open,top:r.top,bottom:r.bottom,scrollY,summaryVisible:!!e.querySelector('summary')?.getBoundingClientRect().height,tableCheckVisibility:e.querySelector('table')?.checkVisibility?.({contentVisibilityAuto:true,checkVisibilityCSS:true})??null,active:{tag:document.activeElement.tagName,id:document.activeElement.id},scrollBehavior:getComputedStyle(document.documentElement).scrollBehavior}},target);
   assert.equal(state.hash,`#${target}`);assert.equal(state.tag,'DETAILS');assert.equal(state.summaryVisible,true);assert.deepEqual(pageErrors,[]);results.push({kind:'detail',variant,width,target,js,round,state,pageErrors});
  }catch(e){errors.push({kind:'detail',variant,width,target,js,round,error:e.stack})}finally{await context.close()}
 }
 if(process.env.ONLY!=='detail') for(const variant of ['baseline','candidate']) for(const width of [768,1280]) for(let round=1;round<=Number(process.env.ROUNDS||2);round++){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});const page=await context.newPage();page.setDefaultTimeout(8000);page.setDefaultNavigationTimeout(20000);const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  try{
   const response=await page.goto(`${urls[variant]}/films/the-truman-show?spoilers=full`,{waitUntil:'load'});assert.equal(response.status(),200);await page.waitForTimeout(700);
   const appendix=page.locator('#film-evidence-appendix');await appendix.locator(':scope > summary').click();assert.equal(await appendix.evaluate(e=>e.open),true);
   const link=appendix.locator('a[href^="#evidence-"]:visible').first();await link.waitFor({state:'visible'});await link.scrollIntoViewIfNeeded();await link.focus();
   const before=await page.evaluate(()=>({id:document.activeElement.id,tag:document.activeElement.tagName,href:document.activeElement.getAttribute('href'),text:document.activeElement.textContent.trim().slice(0,80)}));assert.equal(before.tag,'A');assert.ok(before.href.startsWith('#evidence-'));
   await page.keyboard.press('Enter');await page.waitForTimeout(3000);
   const after=await page.evaluate(()=>{const id=decodeURIComponent(location.hash.slice(1)),target=document.getElementById(id),active=document.activeElement;return {hash:location.hash,target:target?{id:target.id,tag:target.tagName,top:target.getBoundingClientRect().top,containsActive:target.contains(active),detailsOpen:target.closest('details')?.open??null}:null,active:{id:active.id,tag:active.tagName,href:active.getAttribute('href'),text:active.textContent.trim().slice(0,80)},scrollY}});
   assert.equal(after.hash,before.href);assert.ok(after.target);assert.deepEqual(pageErrors,[]);results.push({kind:'keyboard-citation',variant,width,round,before,after,pageErrors});
  }catch(e){errors.push({kind:'keyboard-citation',variant,width,round,error:e.stack})}finally{await context.close()}
 }
}finally{await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2))}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
