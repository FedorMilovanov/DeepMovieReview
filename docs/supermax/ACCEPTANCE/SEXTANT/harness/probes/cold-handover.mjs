// Cold/warm, same deep-link; accumulates non-input layout-shift entries (not field CLS).
// Usage: BROWSER_DIR=<prefix> node cold-handover.mjs label=http://host ...
import path from 'node:path';import {pathToFileURL} from 'node:url';
const root=process.env.BROWSER_DIR;if(!root)throw Error('BROWSER_DIR required');const pkg=path.join(root,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);const {default:C}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);
const targets=process.argv.slice(2).map(s=>{const i=s.indexOf('=');if(i<1)throw Error('expected label=url');return {label:s.slice(0,i),base:s.slice(i+1).replace(/\/$/,'')}});if(!targets.length)throw Error('targets required');
const route=process.env.COLD_ROUTE??'/films/the-truman-show/article?spoilers=major#truman-article-bonds';if(!route.startsWith('/'))throw Error('COLD_ROUTE must be an absolute path');
const delays=(process.env.FONT_DELAYS??'0,300,700').split(',').map(x=>x==='abort'?x:Number(x));
if(delays.some(x=>x!=='abort'&&(!Number.isFinite(x)||x<0)))throw Error('Invalid FONT_DELAYS');
const browser=await chromium.launch({executablePath:await C.executablePath(),headless:true,args:['--no-sandbox']});
console.log(JSON.stringify({kind:'metadata',browser:browser.version(),viewport:{width:768,height:1024},target:'truman-article-bonds',route,fontDelaysMs:delays,runs:3,note:'Local non-input layout-shift sum; not field CLS or complete canonical-reader audit.'}));
try{for(const delay of delays)for(let run=1;run<=3;run++)for(const {label,base} of targets){
 const ctx=await browser.newContext({viewport:{width:768,height:1024},reducedMotion:'reduce'});let fontRequests=0;const errors=[];
 try{
  await ctx.route('**/*.woff2',async r=>{fontRequests++;if(delay==='abort'){await r.abort('blockedbyclient').catch(()=>{});return;}if(delay)await new Promise(resolve=>setTimeout(resolve,delay));await r.continue().catch(()=>{});});
  await ctx.addInitScript(()=>{window.__sextantShifts=[];new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__sextantShifts.push({value:e.value,startTime:e.startTime,sources:(e.sources??[]).map(s=>s.node?`${s.node.tagName||''}.${String(s.node.className||'').slice(0,60)}`:'?')});}).observe({type:'layout-shift',buffered:true});});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));const start=Date.now();const response=await page.goto(`${base}${route}`,{waitUntil:'load',timeout:45000});
  await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const measure=()=>page.evaluate(()=>{const el=document.getElementById('truman-article-bonds');const top=el?.getBoundingClientRect().top??null;const expected=el?parseFloat(getComputedStyle(el).scrollMarginBlockStart)+parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop):null;return {url:location.href,top,expected,delta:top===null?null:top-expected,shiftSum:window.__sextantShifts.reduce((n,x)=>n+x.value,0),shiftCount:window.__sextantShifts.length,hydratedTriggerVisible:!!document.querySelector('.readingOutlineTrigger')?.checkVisibility()};});
  const early=await measure(),earlyMs=Date.now()-start;await page.waitForTimeout(1500);const later=await measure();await page.waitForTimeout(2000);const final=await measure();const shifts=await page.evaluate(()=>window.__sextantShifts);
  console.log(JSON.stringify({label,delay,run,status:response.status(),fontRequests,earlyMs,early,later,final,shifts,errors}));
 }catch(e){console.log(JSON.stringify({label,delay,run,fontRequests,error:String(e),errors}));}finally{await ctx.close();}
}}finally{await browser.close();}
