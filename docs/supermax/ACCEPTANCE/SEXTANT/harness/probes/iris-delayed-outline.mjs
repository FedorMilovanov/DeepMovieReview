// IRIS R37 long-running external script failures and late successes.
// BROWSER_DIR=<prefix> SHOT_DIR=<path> node iris-delayed-outline.mjs <base>
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.env.BROWSER_DIR, base=process.argv[2]?.replace(/\/$/,'');
if(!root||!base)throw Error('BROWSER_DIR and base URL required');
const pkg=path.join(root,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(pkg,'playwright-core/index.mjs')).href);
const {default:C}=await import(pathToFileURL(path.join(pkg,'@sparticuz/chromium/build/index.js')).href);
const shots=process.env.SHOT_DIR;if(shots)await fs.mkdir(shots,{recursive:true});
const extended=process.env.OUTLINE_EXTENDED==='1';
const times=extended?[1500,4000,10500,15800,18500,29500,31500,42000]:[1500,4000,10500,15800,18500];
const modes=extended?[['late',17000,2],['pending',null,1],['late',40000,1]]:[['control',2000,1],['late',17000,2],['pending',null,1]];
const browser=await chromium.launch({executablePath:await C.executablePath(),headless:true,args:['--no-sandbox']});
console.log(JSON.stringify({kind:'metadata',browser:browser.version(),route:'/films/the-truman-show?spoilers=major',target:'truman-article-bonds',samplesMs:times,conditions:'fresh contexts; reduce; programmatic scroll ~1s; all external scripts delayed or held indefinitely; observer excludes hadRecentInput'}));
try {for(const [width,height] of [[390,844],[1440,900]])for(const [mode,delay,runs] of modes)for(let run=1;run<=runs;run++){
 const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}),pending=[],errors=[];let scriptRequests=0;
 try {
  await context.route('**/*',async route=>{if(route.request().resourceType()==='script'){scriptRequests++;if(mode==='pending'){await new Promise(resolve=>pending.push(resolve));await route.abort().catch(()=>{});return;}await new Promise(resolve=>setTimeout(resolve,delay));}await route.continue().catch(()=>{});});
  await context.addInitScript(()=>{window.__shifts=[];new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__shifts.push({value:e.value,startTime:e.startTime,sources:(e.sources??[]).map(s=>s.node?`${s.node.tagName||''}.${String(s.node.className||'').slice(0,60)}`:'?')});}).observe({type:'layout-shift',buffered:true});});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const start=Date.now();const res=await page.goto(`${base}/films/the-truman-show?spoilers=major`,{waitUntil:'commit',timeout:30000});
  await page.locator('#truman-article-bonds').waitFor({state:'attached',timeout:30000});const wait=async ms=>{const d=ms-(Date.now()-start);if(d>0)await page.waitForTimeout(d);};
  await wait(1000);await page.locator('#truman-article-bonds').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));const samples=[];
  for(const ms of times){await wait(ms);const snap=await page.evaluate(()=>{const f=document.querySelector('nav.articleOutline[aria-label="Разделы статьи без JavaScript"]'),t=document.querySelector('.readingOutlineTrigger'),slot=document.getElementById('reading-outline-slot'),target=document.getElementById('truman-article-bonds');const vis=e=>!!e&&e.checkVisibility({checkVisibilityCSS:true})&&e.getBoundingClientRect().height>0;return {url:location.href,readyState:document.readyState,readerMarker:document.documentElement.getAttribute('data-scripting-reader'),fallbackPresent:!!f,fallbackVisible:vis(f),fallbackDisplay:f?getComputedStyle(f).display:null,fallbackHeight:f?f.getBoundingClientRect().height:null,fallbackLinks:f?.querySelectorAll('a').length??0,triggerVisible:vis(t),slotChildren:slot?.childElementCount??null,targetTop:target?.getBoundingClientRect().top??null,scrollY,shiftSum:window.__shifts.reduce((n,s)=>n+s.value,0)};});samples.push({requestedMs:ms,elapsedMs:Date.now()-start,...snap});
   if(shots&&mode==='late'&&run===1&&[10500,15800,18500].includes(ms))await page.screenshot({path:path.join(shots,`late-${width}-${ms}.png`)});
  }
  let link=null;if(mode==='pending'&&samples.at(-1).fallbackVisible){const first=page.locator('nav.articleOutline[aria-label="Разделы статьи без JavaScript"] a').first();const href=await first.getAttribute('href');await first.click({timeout:8000});link={href,hash:await page.evaluate(()=>location.hash)};}
  console.log(JSON.stringify({width,height,mode,delay,run,status:res.status(),scriptRequests,pendingRequests:pending.length,samples,link,shifts:await page.evaluate(()=>window.__shifts),errors}));
 }catch(e){console.log(JSON.stringify({width,height,mode,delay,run,scriptRequests,error:String(e),errors}));}
 finally{pending.forEach(resolve=>resolve());await context.close();}
}}finally{await browser.close();}
