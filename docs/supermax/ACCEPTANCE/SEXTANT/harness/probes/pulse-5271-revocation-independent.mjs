// #160 + PULSE 0001/0002 vs +0003. Real browser, synthetic connection API,
// CDP throttling and optionally delayed play rejection; not a physical carrier.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required'],headless:true});const results=[];
async function run(variant,base,scenario){
 const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'no-preference'});
 await context.addInitScript(({inject})=>{
  const c=Object.assign(new EventTarget(),{saveData:false,effectiveType:'4g',downlink:10,rtt:50});Object.defineProperty(navigator,'connection',{configurable:true,value:c});
  window.__playInjections=0;
  if(inject){const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.matches('video.brandEmblemVideo')&&window.__playInjections++===0)return new Promise((_,reject)=>setTimeout(()=>reject(new Error('controlled delayed play failure')),1500));return play.call(this);};}
 },{inject:scenario==='late-play-rejection'});
 const page=await context.newPage(),cdp=await context.newCDPSession(page),events=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));await cdp.send('Network.enable');
 cdp.on('Network.requestWillBeSent',e=>{if(e.request.url.includes('caustics-hover.mp4'))events.push({type:'request',id:e.requestId,t:Date.now()});});
 cdp.on('Network.dataReceived',e=>events.push({type:'data',id:e.requestId,bytes:e.dataLength,t:Date.now()}));
 cdp.on('Network.loadingFailed',e=>events.push({type:'failed',id:e.requestId,error:e.errorText,canceled:e.canceled,t:Date.now()}));
 cdp.on('Network.loadingFinished',e=>events.push({type:'finished',id:e.requestId,bytes:e.encodedDataLength,t:Date.now()}));
 await page.goto(base+'/',{waitUntil:'networkidle',timeout:30000});await page.waitForTimeout(1200);
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:30,downloadThroughput:12000,uploadThroughput:12000});
 await page.locator('.brand').hover();await page.waitForFunction(()=>!!document.querySelector('video.brandEmblemVideo')?.getAttribute('src'));
 const snapshot=()=>page.evaluate(()=>{const v=document.querySelector('video.brandEmblemVideo'),svg=document.querySelector('svg.brandEmblem');return {src:v?.getAttribute('src'),paused:v?.paused,readyState:v?.readyState,videoPlaying:v?.getAttribute('data-playing'),svgHidden:svg?.getAttribute('data-hidden'),saver:document.documentElement.dataset.dataSaver,playInjections:window.__playInjections};});
 const before=await snapshot(),toggleAt=Date.now();await page.evaluate(()=>{navigator.connection.saveData=true;navigator.connection.dispatchEvent(new Event('change'));});await page.waitForTimeout(700);const after=await snapshot();await page.waitForTimeout(5000);const settled=await snapshot();
 const req=events.find(x=>x.type==='request');if(scenario==='normal')assert.ok(req,'normal hover should start emblem request');const postBytes=req?events.filter(x=>x.type==='data'&&x.id===req.id&&x.t>toggleAt).reduce((n,x)=>n+x.bytes,0):null;const requestEvents=req?events.filter(x=>x.id===req.id):[];
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await page.mouse.move(1100,700);await page.evaluate(()=>{navigator.connection.saveData=false;navigator.connection.dispatchEvent(new Event('change'));});await page.waitForTimeout(300);await page.locator('.brand').hover();await page.waitForFunction(()=>!!document.querySelector('video.brandEmblemVideo')?.getAttribute('src'));await page.waitForTimeout(600);const rehover=await snapshot();
 results.push({variant,scenario,before,after,settled,rehover,toggleAt,postBytes,requestEvents,errors});await context.close();
}
try{
 for(const [v,b] of [['old',process.env.OLD_URL],['revised',process.env.REVISED_URL]])for(const scenario of ['normal','late-play-rejection'])for(let i=0;i<3;i++)await run(v,b,scenario);
 for(const r of results){assert.equal(r.before.src,'/art/caustics-hover.mp4');assert.equal(r.after.saver,'true');assert.equal(r.after.paused,true);assert.equal(r.rehover.saver,'false');assert.equal(r.rehover.src,'/art/caustics-hover.mp4');assert.equal(r.rehover.paused,false);assert.equal(r.rehover.readyState,4);assert.equal(r.rehover.videoPlaying,'true');assert.deepEqual(r.errors,[]);if(r.scenario==='late-play-rejection')assert.ok(r.before.playInjections>0);
  if(r.variant==='revised'){assert.equal(r.after.src,null);assert.equal(r.settled.src,null);assert.equal(r.settled.svgHidden,null);assert.equal(r.settled.videoPlaying,null);if(r.scenario==='normal')assert.equal(r.postBytes,0);}else{assert.equal(r.after.src,'/art/caustics-hover.mp4');if(r.scenario==='normal')assert.ok(r.postBytes>0);}}
 writeFileSync(process.env.OUTPUT_FILE,JSON.stringify({node:process.version,browser:browser.version(),results},null,2));console.log(JSON.stringify(results.map(({variant,scenario,before,after,settled,rehover,postBytes,requestEvents})=>({variant,scenario,before,after,settled,rehover,postBytes,requestEvents:requestEvents.filter(x=>x.type!=='data')})),null,2));
} finally {await browser.close();}
