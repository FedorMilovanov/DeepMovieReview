// Controlled fonts gate: wheel cancellation vs no-input observer lifecycle.
// MutationObserver wrapping delegates to the browser; sentinel is synthetic.
import {pathToFileURL} from 'node:url';import {writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});const results=[],errors=[];
try{for(const variant of ['baseline','candidate'])for(const width of [768,1280])for(const mode of ['wheel','no-input'])for(let round=1;round<=2;round++){
 const base=variant==='baseline'?process.env.BASELINE_URL:process.env.CANDIDATE_URL;
 const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});
 let release;const gate=new Promise(r=>release=r);let held=0;
 await context.route('**/*.woff2',async r=>{held++;await gate;try{await r.continue()}catch{}});
 await context.addInitScript(()=>{const Orig=MutationObserver;window.__observers=[];window.__wheels=[];class Trace extends Orig{
  constructor(callback){const row={id:window.__observers.length,callback:String(callback).slice(0,180),observes:[],disconnects:0,deliveries:[]};super((rs,o)=>{row.deliveries.push({t:performance.now(),ids:rs.flatMap(r=>[...r.addedNodes,...r.removedNodes].map(n=>n.id).filter(Boolean))});return callback.call(o,rs,o)});this.row=row;window.__observers.push(row)}
  observe(t,o){this.row.observes.push({t:performance.now(),target:t===document.body?'BODY':t.nodeName,options:{...o}});return super.observe(t,o)}disconnect(){this.row.disconnects++;return super.disconnect()}}
  window.MutationObserver=Trace;window.addEventListener('wheel',e=>window.__wheels.push({t:performance.now(),trusted:e.isTrusted,dy:e.deltaY}),{capture:true,passive:true});
 });
 const page=await context.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
 const snapshot=()=>page.evaluate(()=>({y:scrollY,behavior:document.documentElement.style.scrollBehavior,fonts:document.fonts.status,observers:structuredClone(window.__observers),wheel:window.__wheels}));
 const sentinel=async id=>{await page.evaluate(id=>{const e=document.createElement('div');e.id=id;document.querySelector('main').append(e);e.remove()},id);await page.waitForTimeout(100)};
 try{
  const resp=await page.goto(`${base}/films/the-truman-show?spoilers=full#truman-article-camera-film`,{waitUntil:'commit'});assert.equal(resp.status(),200);
  await page.waitForSelector('#truman-article-camera-film',{state:'attached'});await page.waitForFunction(()=>document.fonts.status==='loading'&&document.documentElement.style.scrollBehavior==='auto'&&window.__observers.some(o=>o.observes.some(x=>x.target==='BODY'&&x.options.subtree)),null,{timeout:15000});assert.ok(held>0);
  const initial=await snapshot();
  if(mode==='wheel'){await page.mouse.move(width/2,450);await page.mouse.wheel(0,450);await page.waitForFunction(()=>document.documentElement.style.scrollBehavior!=='auto',null,{timeout:5000});await page.waitForTimeout(200)}
  await sentinel('sextant-before-font-release');const beforeRelease=await snapshot();
  if(mode==='wheel')assert.ok(beforeRelease.wheel.some(w=>w.trusted&&w.dy===450),'trusted wheel missing');
  release();await page.waitForLoadState('load');await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(3500);
  await sentinel('sextant-after-font-release');const final=await snapshot();assert.deepEqual(pageErrors,[]);
  results.push({variant,width,mode,round,held,initial,beforeRelease,final,pageErrors});
 }catch(error){errors.push({variant,width,mode,round,error:error.stack,pageErrors})}finally{release();await context.close()}
}}finally{await browser.close();await writeFile(process.env.OUTPUT,JSON.stringify({results,errors},null,2))}
console.log(JSON.stringify({cases:results.length,errors},null,2));if(errors.length)process.exitCode=1;
