// Exact #160 vs #160 + published PULSE 0001/0002, production servers.
// Local Chromium/Network Information API emulation; not physical-network evidence.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required'],headless:true});
const results=[];
async function run(base,variant,scenario) {
 const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:scenario==='reduced'?'reduce':'no-preference'});
 await context.addInitScript(({initial,slow,lite})=>{
   const c=Object.assign(new EventTarget(),{saveData:initial,effectiveType:slow?'slow-2g':'4g',downlink:10,rtt:50});
   Object.defineProperty(navigator,'connection',{configurable:true,value:c});
   if(lite)localStorage.setItem('dmr:experience-mode','lite');
 },{initial:scenario==='save',slow:scenario==='slow',lite:scenario==='lite'});
 const page=await context.newPage();const req=[],events=[],errors=[];
 page.on('request',r=>{if(/\.mp4(?:\?|$)/.test(r.url()))req.push({url:new URL(r.url()).pathname,t:Date.now()});});
 page.on('pageerror',e=>errors.push(String(e)));
 const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');
 cdp.on('Network.dataReceived',e=>events.push({type:'data',id:e.requestId,bytes:e.dataLength,t:Date.now()}));
 cdp.on('Network.loadingFinished',e=>events.push({type:'finished',id:e.requestId,bytes:e.encodedDataLength,t:Date.now()}));
 cdp.on('Network.requestWillBeSent',e=>{if(e.request.url.includes('caustics-hover.mp4'))events.push({type:'emblem-request',id:e.requestId,url:e.request.url,t:Date.now()});});
 await page.goto(base+'/',{waitUntil:'networkidle',timeout:30000});await page.waitForTimeout(1400);
 async function snap(){return page.evaluate(()=>({dataSaver:document.documentElement.dataset.dataSaver??null,heroMotion:document.querySelector('.observatoryHero')?.getAttribute('data-motion'),hero:[...document.querySelectorAll('video.heroDepthVideo')].map(v=>({src:v.getAttribute('src'),paused:v.paused})),reel:[...document.querySelectorAll('video.coverReelVideo')].map(v=>({src:v.getAttribute('src'),paused:v.paused})),emblem:(()=>{const v=document.querySelector('video.brandEmblemVideo');return {src:v?.getAttribute('src'),paused:v?.paused,readyState:v?.readyState}})(),posters:[...document.querySelectorAll('.observatoryPicture img,.coverReelPoster img')].map(x=>({complete:x.complete,width:x.naturalWidth}))}));}
 let before=null,after=null,afterRestore=null,toggleAt=null;
 if(scenario==='hover-toggle'){
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:30,downloadThroughput:12000,uploadThroughput:12000});
   await page.locator('.brand').hover();await page.waitForFunction(()=>!!document.querySelector('video.brandEmblemVideo')?.getAttribute('src'));before=await snap();
   toggleAt=Date.now();await page.evaluate(()=>{navigator.connection.saveData=true;navigator.connection.dispatchEvent(new Event('change'));});
   await page.waitForTimeout(700);after=await snap();await page.waitForTimeout(5500);
 } else {
   await page.locator('#films').scrollIntoViewIfNeeded();await page.waitForTimeout(1800);before=await snap();
   if(scenario==='save'||scenario==='normal') {await page.locator('.brand').hover();await page.waitForTimeout(500);after=await snap();}
   if(scenario==='toggle') {toggleAt=Date.now();await page.evaluate(()=>{navigator.connection.saveData=true;navigator.connection.dispatchEvent(new Event('change'));});await page.waitForTimeout(900);after=await snap();await page.evaluate(()=>{navigator.connection.saveData=false;navigator.connection.dispatchEvent(new Event('change'));});await page.waitForTimeout(1400);afterRestore=await snap();}
 }
 const entry={base,variant,scenario,requests:req,before,after,afterRestore,toggleAt,events:scenario==='hover-toggle'?events:[],errors};results.push(entry);await context.close();return entry;
}
try{
 const pairs=process.env.ONLY_PATCHED ? [['patched',process.env.PATCHED_URL]] : [['base',process.env.BASE_URL],['patched',process.env.PATCHED_URL]];
 const scenarios=process.env.SCENARIOS?.split(',') ?? ['normal','save','slow','reduced','lite','toggle','hover-toggle'];
 for(const [variant,base] of pairs)for(const scenario of scenarios)for(let i=0;i<3;i++)await run(base,variant,scenario);
 const rows=(v,s)=>results.filter(x=>x.variant===v&&x.scenario===s);
 for(const scenario of ['save','slow'])for(const r of rows('patched',scenario)){assert.equal(r.requests.length,0,`${scenario} ${JSON.stringify(r.requests)}`);assert.equal(r.before.heroMotion,'off');assert.ok(r.before.posters.some(p=>p.complete&&p.width>0));}
 for(const r of rows('base','save'))assert.ok(r.requests.length>0);
 for(const v of ['base','patched'])for(const r of rows(v,'normal')){assert.ok(r.requests.length>0);assert.equal(r.before.heroMotion,'on');assert.ok(r.before.hero.some(x=>x.src));assert.ok(r.before.reel.some(x=>x.src));}
 for(const s of ['reduced','lite'])for(const r of rows('patched',s))assert.equal(r.requests.length,0,s);
 for(const r of rows('patched','toggle')){assert.equal(r.after.dataSaver,'true');assert.equal(r.after.heroMotion,'off');assert.ok([...r.after.hero,...r.after.reel].every(x=>!x.src));assert.equal(r.afterRestore.dataSaver,'false');assert.equal(r.afterRestore.heroMotion,'on');assert.ok(r.afterRestore.reel.some(x=>x.src));}
 for(const r of rows('patched','hover-toggle')){assert.ok(r.before.emblem.src);assert.equal(r.after.dataSaver,'true');assert.equal(Boolean(r.after.emblem.src),process.env.EXPECT_DETACHED!=='1');assert.equal(r.after.emblem.paused,true);const id=r.events.find(e=>e.type==='emblem-request')?.id;assert.ok(id);const bytes=r.events.filter(e=>e.id===id&&e.type==='data'&&e.t>r.toggleAt).reduce((a,e)=>a+e.bytes,0);if(process.env.EXPECT_DETACHED!=='1')assert.ok(bytes>0,`expected post-toggle CDP data, got ${bytes}`);}
 assert.ok(results.every(x=>x.errors.length===0));
 writeFileSync(process.env.OUTPUT_FILE,JSON.stringify({node:process.version,browser:browser.version(),results},null,2));
 console.log(JSON.stringify(results.map(({variant,scenario,requests,before,after,afterRestore,toggleAt,events})=>{const id=events.find(e=>e.type==='emblem-request')?.id;return {variant,scenario,requests:requests.length,motion:before.heroMotion,reel:before.reel.filter(x=>x.src).length,emblem:after?.emblem,afterMotion:after?.heroMotion,restoredMotion:afterRestore?.heroMotion,postToggleEmblemData:events.filter(e=>e.id===id&&e.type==='data'&&e.t>toggleAt).reduce((a,e)=>a+e.bytes,0)};}),null,2));
}finally{await browser.close();}
