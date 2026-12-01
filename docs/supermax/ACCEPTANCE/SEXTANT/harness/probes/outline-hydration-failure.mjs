// Outline under actual JS, disabled, failed, pending, and HTTP-200-empty external scripts.
// HTTP-200-empty is a synthetic failure, not evidence the server ships empty bundles.
// Usage: BROWSER_DIR=/tmp/sextant-public/browser node outline-hydration-failure.mjs label=http://host ...
import path from 'node:path';import{pathToFileURL}from'node:url';
const root=process.env.BROWSER_DIR;if(!root)throw Error('BROWSER_DIR required');const pkg=path.join(root,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);const {default:C}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);
const targets=process.argv.slice(2).map(s=>{const i=s.indexOf('=');if(i<1)throw Error('label=url required');return {label:s.slice(0,i),base:s.slice(i+1).replace(/\/$/,'')}});if(!targets.length)throw Error('targets required');
const browser=await chromium.launch({executablePath:await C.executablePath(),headless:true,args:['--no-sandbox']});
console.log(JSON.stringify({kind:'metadata',browser:browser.version(),route:'/films/the-truman-show/article?spoilers=full',sampleMs:3500,note:'HTTP-200-empty and pending modes are synthetic network conditions; not evidence of production failures.'}));
try{for(const {label,base} of targets)for(const [width,height] of [[390,844],[1440,900]])for(const mode of ['js','no-js','abort','pending','empty-200']){
 const ctx=await browser.newContext({viewport:{width,height},javaScriptEnabled:mode!=='no-js',reducedMotion:'reduce'});let scriptRequests=0;const pending=[];const errors=[];
 try{
  if(['abort','pending','empty-200'].includes(mode))await ctx.route('**/*',async route=>{if(route.request().resourceType()!=='script'){await route.continue().catch(()=>{});return;}scriptRequests++;
   if(mode==='abort')await route.abort('blockedbyclient').catch(()=>{});
   else if(mode==='empty-200')await route.fulfill({status:200,contentType:'application/javascript',body:'/* synthetic empty HTTP-200 script */'}).catch(()=>{});
   else {await new Promise(resolve=>pending.push(resolve));await route.abort('aborted').catch(()=>{});}
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));const response=await page.goto(`${base}/films/the-truman-show/article?spoilers=full`,{waitUntil:'commit',timeout:30000});await page.locator('h1').first().waitFor({state:'attached',timeout:30000});await page.waitForTimeout(3500);
  const measure=()=>{const fallback=document.querySelector('nav.articleOutline[aria-label="Разделы статьи без JavaScript"]'),trigger=document.querySelector('.readingOutlineTrigger');const isVisible=e=>!!e&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().height>0;const rect=e=>e?({height:e.getBoundingClientRect().height,display:getComputedStyle(e).display}):null;return {url:location.href,readyState:document.readyState,scriptsBlocked:document.documentElement.dataset.scriptsBlocked??null,jsMarker:document.documentElement.dataset.js??null,fallbackPresent:!!fallback,fallbackVisible:isVisible(fallback),fallback:rect(fallback),fallbackLinks:fallback?.querySelectorAll('a').length??0,triggerPresent:!!trigger,triggerVisible:isVisible(trigger),trigger:rect(trigger)};};
  const snapshot=await page.evaluate(measure); let after10500ms=null;
  if(mode==='pending'||mode==='empty-200'){await page.waitForTimeout(7000);after10500ms=await page.evaluate(measure);}
  let linkResult=null;const linkSnapshot=after10500ms??snapshot;if(linkSnapshot.fallbackVisible&&linkSnapshot.fallbackLinks){const link=page.locator('nav.articleOutline[aria-label="Разделы статьи без JavaScript"] a').first();const href=await link.getAttribute('href');await link.click({timeout:8000});linkResult={href,hash:await page.evaluate(()=>location.hash)};}
  console.log(JSON.stringify({label,width,height,mode,status:response?.status(),scriptRequests,pendingRequests:pending.length,snapshot,after10500ms,linkResult,errors}));
 }catch(e){console.log(JSON.stringify({label,width,height,mode,scriptRequests,pendingRequests:pending.length,error:String(e),errors}));}
 finally {for(const resolve of pending)resolve();await ctx.close();}
}}finally{await browser.close();}
