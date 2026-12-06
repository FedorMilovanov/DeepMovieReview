// No-JS reader link and native disclosure control, Chromium only.
import {pathToFileURL} from 'node:url';import {writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});const results=[],errors=[];
try{for(const variant of ['baseline','candidate']) for(const width of [768,1280]) for(let round=1;round<=3;round++){
 const base=variant==='baseline'?process.env.BASELINE_URL:process.env.CANDIDATE_URL;
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});const page=await context.newPage();
 try{
  const response=await page.goto(`${base}/films/the-truman-show?spoilers=full`,{waitUntil:'load'});assert.equal(response.status(),200);await page.evaluate(()=>document.fonts.ready);
  await page.locator('a[href="#film-evidence-appendix"]').first().click();await page.waitForTimeout(500);
  const disclosure=page.locator('#film-evidence-appendix');const measure=()=>disclosure.evaluate(e=>({hash:location.hash,open:e.open,summary:e.querySelector('summary')?.textContent.trim(),links:e.querySelectorAll('a').length,firstHref:e.querySelector('a')?.getAttribute('href'),top:e.getBoundingClientRect().top,height:e.getBoundingClientRect().height,y:scrollY,max:document.documentElement.scrollHeight-innerHeight}));
  const before=await measure();assert.equal(before.hash,'#film-evidence-appendix');assert.equal(before.open,false);
  await disclosure.locator('summary').first().click();const after=await measure();assert.equal(after.open,true);assert.ok(after.links>0);
  results.push({variant,width,round,before,after});
 }catch(error){errors.push({variant,width,round,error:error.stack})}finally{await context.close()}
}}finally{await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2))}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
