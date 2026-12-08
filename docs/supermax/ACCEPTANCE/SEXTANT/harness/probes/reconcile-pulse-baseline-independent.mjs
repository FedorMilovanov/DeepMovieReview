// Exact integrated HEAD behavior, synthetic Network Information API, isolated local production only.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required'],headless:true});
const results=[];
try {
 for(const scenario of ['normal','save','reduced']) for(let run=1;run<=3;run++){
  const ctx=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:scenario==='reduced'?'reduce':'no-preference'});
  await ctx.addInitScript(save=>{Object.defineProperty(navigator,'connection',{configurable:true,value:Object.assign(new EventTarget(),{saveData:save,effectiveType:'4g',downlink:10,rtt:50})});},scenario==='save');
  const p=await ctx.newPage(),requests=[],errors=[];
  p.on('request',r=>{if(/\.mp4(?:\?|$)/.test(r.url()))requests.push(new URL(r.url()).pathname)});p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(process.env.BASE_URL+'/',{waitUntil:'networkidle'});await p.waitForTimeout(1200);await p.locator('#films').scrollIntoViewIfNeeded();await p.waitForTimeout(1600);
  await p.locator('.brand').hover();await p.waitForTimeout(900);
  const snap=await p.evaluate(()=>({dataSaver:document.documentElement.dataset.dataSaver??null,heroMotion:document.querySelector('.observatoryHero')?.getAttribute('data-motion'),hero:[...document.querySelectorAll('video.heroDepthVideo')].map(x=>x.getAttribute('src')),reel:[...document.querySelectorAll('video.coverReelVideo')].map(x=>x.getAttribute('src')),emblem:document.querySelector('video.brandEmblemVideo')?.getAttribute('src')??null,posters:[...document.querySelectorAll('.observatoryPicture img,.coverReelPoster img')].map(x=>({complete:x.complete,width:x.naturalWidth}))}));
  assert.deepEqual(errors,[]);assert.ok(snap.posters.some(x=>x.complete&&x.width>0));
  if(scenario==='reduced')assert.equal(requests.length,0);
  else {assert.ok(requests.length>0);assert.equal(snap.heroMotion,'on');assert.ok(snap.hero.some(Boolean));assert.ok(snap.reel.some(Boolean));if(scenario==='normal')assert.ok(snap.emblem);else assert.equal(snap.emblem,null);}
  results.push({scenario,run,requests,snap,errors});await ctx.close();
 }
 writeFileSync(process.env.OUTPUT_FILE,JSON.stringify({browser:browser.version(),node:process.version,results},null,2));
 console.log(JSON.stringify(results.map(x=>({scenario:x.scenario,run:x.run,requests:x.requests,heroMotion:x.snap.heroMotion,emblem:x.snap.emblem,posters:x.snap.posters.filter(p=>p.complete&&p.width>0).length})),null,2));
} finally {await browser.close()}
