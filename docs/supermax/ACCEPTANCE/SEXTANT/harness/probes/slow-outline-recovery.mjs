// Simulate successful slow external scripts, inspect recovery and later hydration.
// Usage: BROWSER_DIR=<prefix> node slow-outline-recovery.mjs <base-url> <label>
import path from 'node:path';import{pathToFileURL}from'node:url';
const root=process.env.BROWSER_DIR;const [input,label]=process.argv.slice(2);if(!root||!input||!label)throw Error('BROWSER_DIR, URL and label required');const base=input.replace(/\/$/,'');const pkg=path.join(root,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);const {default:C}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);
const width=Number(process.env.VIEWPORT_WIDTH??1440),height=width===390?844:900;
const delays=(process.env.SCRIPT_DELAYS??'2000,7000').split(',').map(Number);if(delays.some(x=>!Number.isFinite(x)||x<0||x>11000))throw Error('SCRIPT_DELAYS must be 0..11000ms');
const browser=await chromium.launch({executablePath:await C.executablePath(),headless:true,args:['--no-sandbox']});
console.log(JSON.stringify({kind:'metadata',browser:browser.version(),label,viewport:{width,height},path:'/films/the-truman-show/article?spoilers=major',target:'truman-article-bonds',delaysMs:delays,runs:2,note:'External scripts delayed then allowed to load normally; programmatic scroll at ~1s; laboratory non-input layout-shift sum.'}));
try{for(const delay of delays)for(let run=1;run<=2;run++){
 const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});let scripts=0;const errors=[];
 try{
  await ctx.route('**/*',async r=>{if(r.request().resourceType()==='script'){scripts++;await new Promise(resolve=>setTimeout(resolve,delay));}await r.continue().catch(()=>{});});
  await ctx.addInitScript(()=>{window.__probeShifts=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__probeShifts.push({value:e.value,startTime:e.startTime,sources:(e.sources??[]).map(s=>s.node?`${s.node.tagName||''}.${String(s.node.className||'').slice(0,50)}`:'?')});}).observe({type:'layout-shift',buffered:true});});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));const start=Date.now();const response=await page.goto(`${base}/films/the-truman-show/article?spoilers=major`,{waitUntil:'commit',timeout:30000});await page.locator('#truman-article-bonds').waitFor({state:'attached',timeout:30000});
  const waitUntil=async ms=>{const remaining=ms-(Date.now()-start);if(remaining>0)await page.waitForTimeout(remaining);};
  await waitUntil(1000);await page.locator('#truman-article-bonds').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
  const samples=[];
  for(const at of [1500,4000,5500,7500,10000,12000]){await waitUntil(at);const snapshot=await page.evaluate(()=>{const f=document.querySelector('nav.articleOutline[aria-label="Разделы статьи без JavaScript"]'),t=document.querySelector('.readingOutlineTrigger'),slot=document.querySelector('#reading-outline-slot'),target=document.getElementById('truman-article-bonds');return{jsMarker:document.documentElement.dataset.js??null,scriptsBlocked:document.documentElement.dataset.scriptsBlocked??null,fallbackPresent:!!f,fallbackDisplay:f?getComputedStyle(f).display:null,fallbackHeight:f?f.getBoundingClientRect().height:null,triggerVisible:!!t&&t.checkVisibility({checkVisibilityCSS:true})&&t.getBoundingClientRect().height>0,slotChildren:slot?.childElementCount??null,targetTop:target?.getBoundingClientRect().top??null,scrollY,readyState:document.readyState,shiftSum:window.__probeShifts.reduce((n,x)=>n+x.value,0)}});samples.push({requestedMs:at,elapsedMs:Date.now()-start,...snapshot});}
  console.log(JSON.stringify({label,delay,run,status:response.status(),scripts,samples,shifts:await page.evaluate(()=>window.__probeShifts),errors}));
 }catch(e){console.log(JSON.stringify({label,delay,run,scripts,error:String(e),errors}));}finally{await ctx.close();}
}}finally{await browser.close();}
