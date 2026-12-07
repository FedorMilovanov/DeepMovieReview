// Cross-route, real activation against separately built production archives.
import {pathToFileURL} from 'node:url';import {writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const results=[],errors=[],urls={baseline:process.env.BASELINE_URL,candidate:process.env.CANDIDATE_URL};
try{for(const variant of ['baseline','candidate'])for(const width of [768,1280])for(const method of ['keyboard','pointer'])for(let round=1;round<=Number(process.env.ROUNDS||2);round++){
 const ctx=await b.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),p=await ctx.newPage(),pageErrors=[];p.setDefaultTimeout(12000);p.on('pageerror',e=>pageErrors.push(e.message));
 try{
  const response=await p.goto(`${urls[variant]}/films/the-truman-show/dive?spoilers=full`,{waitUntil:'load'});assert.equal(response.status(),200);await p.waitForTimeout(700);
  const link=p.locator('a[href*="#film-evidence-appendix"]').first();await link.scrollIntoViewIfNeeded();const before=await link.evaluate(e=>({href:e.getAttribute('href'),text:e.textContent.trim()}));
  if(method==='keyboard'){await link.focus();assert.equal(await link.evaluate(e=>document.activeElement===e),true);await p.keyboard.press('Enter')}else await link.click();
  await p.waitForURL('**/films/the-truman-show?spoilers=full#film-evidence-appendix');await p.waitForTimeout(3000);
  const after=await p.evaluate(()=>{const t=document.getElementById('film-evidence-appendix');const a=document.activeElement;return {path:location.pathname,hash:location.hash,open:t?.open??null,top:t?.getBoundingClientRect().top??null,active:{tag:a.tagName,id:a.id,text:a.textContent.trim().slice(0,80)},insideTarget:!!t?.contains(a),scrollY}});
  assert.equal(after.path,'/films/the-truman-show');assert.equal(after.hash,'#film-evidence-appendix');assert.deepEqual(pageErrors,[]);results.push({variant,width,method,round,before,after,pageErrors});
 }catch(e){errors.push({variant,width,method,round,error:e.stack})}finally{await ctx.close()}
}}finally{await b.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2))}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
