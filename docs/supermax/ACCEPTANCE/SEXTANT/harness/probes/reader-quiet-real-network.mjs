// Actual Playwright pages and HTTP requests, but intentionally suppress one
// requestfinished callback to model the documented missing-event condition.
// Extracts the exact production observe() body; timers are scaled in the VM.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { setTimeout as sleep } from 'node:timers/promises';
const root=resolve(process.env.REPO_ROOT), out=resolve(process.env.OUTPUT_FILE);
const {chromium:playwright}=await import(pathToFileURL(join(resolve(process.env.PLAYWRIGHT_ROOT),'index.mjs')));
const chromium=(await import(pathToFileURL(join(resolve(process.env.SPARTICUZ_ROOT),'build/index.js')))).default;
const {isDeliveredStatic}=await import(pathToFileURL(join(root,'scripts/lib/settled-requests.mjs')));
const src=readFileSync(join(root,'scripts/reading-quality-audit.mjs'),'utf8'),a=src.indexOf('function observe('),b=src.indexOf('\nasync function withPage(',a);
assert.ok(a>=0&&b>a);const original=src.slice(a,b);
let hold=[], requests=0; const signals=new EventEmitter();
const server=createServer((req,res)=>{ if(req.url==='/blank') {res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end('<!doctype html><title>local control</title>');return;}
 if(req.url==='/_next/static/chunks/a.js'){requests++;hold.push(res);signals.emit('hit',requests);return;}res.writeHead(404);res.end();});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok)); const base=`http://127.0.0.1:${server.address().port}`,url=base+'/_next/static/chunks/a.js';
function release(r){r.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});r.end('window.syntheticChunk=(window.syntheticChunk||0)+1;');}
function nextHit(n){return new Promise(ok=>{if(requests>=n)return ok();function onHit(i){if(i>=n){signals.off('hit',onHit);ok();}}signals.on('hit',onHit);});}
function make(variant){let body=original, delivered=isDeliveredStatic;
 if(variant==='response-update') {body=body.replace('      page.off("request", update);','      page.off("response", update);\n      page.off("request", update);').replace('    page.on("request", update);','    page.on("response", update);\n    page.on("request", update);');}
 if(variant==='identity') {body=body.replace('responded.add(response.url());','responded.add(response.request());');delivered=(r,s)=>['script','stylesheet'].includes(r.resourceType())&&s.has(r);}
 const report={expectedPageErrors:[],pageErrors:[],pageErrorContexts:[],expectedConsole:[],console:[],requests:[],httpErrors:[]};
 const context=vm.createContext({isDeliveredStatic:delivered,report,base,URL,Set,Map,Promise,Error,clearTimeout,setTimeout:(fn,ms,...args)=>setTimeout(fn,ms===10000?350:ms===500?40:ms,...args)});
 return {observe:vm.runInContext(`(${body})`,context),report};}
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true}); const output=[];
try {
 for(const [name,variant] of [['normal-finish','original'],['missing-finish','original'],['missing-finish','response-update'],['never-responds','original'],['never-responds','response-update'],['same-url-second','original'],['same-url-second','identity']]){
  hold=[];requests=0;const context=await browser.newContext();const page=await context.newPage(); await page.goto(base+'/blank');
  const trace=[]; const nativeOn=page.on.bind(page),nativeOff=page.off.bind(page);for(const event of ['request','response','requestfinished','requestfailed']) nativeOn(event,v=>{const u=event==='response'?v.url():v.url();if(u===url) trace.push({event,url:u});});
  let suppressed=0;const wrappers=new Map();if(name==='missing-finish'){
   page.on=(event,fn)=>{if(event!=='requestfinished')return nativeOn(event,fn);const w=r=>{if(r.url()===url){suppressed++;return;}return fn(r);};wrappers.set(fn,w);return nativeOn(event,w);};
   page.off=(event,fn)=>nativeOff(event,wrappers.get(fn)??fn);
  }
  const {observe,report}=make(variant);const quiet=observe(page,name,{phase:'draining'});
  const insert=()=>page.evaluate(src=>{const s=document.createElement('script');s.src=src;document.body.append(s);},url);
  if(name==='same-url-second') {
    const firstFinished=page.waitForEvent('requestfinished',{predicate:r=>r.url()===url,timeout:3000});await insert();await nextHit(1);release(hold[0]);await firstFinished;
    await insert();await nextHit(2);
  } else {await insert();await nextHit(1);}
  const start=Date.now();const q=quiet().then(()=>({ok:true}),e=>({ok:false,error:e.message}));
  if(name==='normal-finish'||name==='missing-finish'){await sleep(60);release(hold[0]);}
  const result=await q;output.push({name,variant,...result,elapsedMs:Date.now()-start,requests,suppressed,heldUnanswered:hold.filter(r=>!r.writableEnded).length,trace:structuredClone(trace),httpErrors:structuredClone(report.httpErrors)});
  for(const r of hold) if(!r.writableEnded)release(r);
  await context.close();
 }
} finally {await browser.close();await new Promise(ok=>server.close(ok));}
const find=(n,v)=>output.find(x=>x.name===n&&x.variant===v);
assert.equal(find('normal-finish','original').ok,true);
assert.equal(find('missing-finish','original').ok,false);assert.equal(find('missing-finish','original').error,'missing-finish: requests did not settle: ');assert.ok(find('missing-finish','original').suppressed>0);
assert.equal(find('missing-finish','response-update').ok,true);
for(const v of ['original','response-update']) {assert.equal(find('never-responds',v).ok,false);assert.match(find('never-responds',v).error,/chunks\/a\.js/);}
assert.equal(find('same-url-second','original').ok,true);assert.equal(find('same-url-second','original').heldUnanswered,1);assert.equal(find('same-url-second','original').trace.filter(e=>e.event==='response').length,1);
assert.equal(find('same-url-second','identity').ok,false);assert.equal(find('same-url-second','identity').requests,2);assert.equal(find('same-url-second','identity').heldUnanswered,1);
writeFileSync(out,JSON.stringify({root,node:process.version,browser:browser.version(),timerMapping:{deadlineMs:350,quietMs:40},output},null,2)); console.log(JSON.stringify(output,null,2));
