// Run the exact source observe() in an isolated VM with Playwright-shaped event
// doubles. Scale only timer constants for speed; not a browser or live CI run.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { setTimeout as sleep } from 'node:timers/promises';
const root=resolve(process.env.REPO_ROOT), out=resolve(process.env.OUTPUT_FILE);
const source=readFileSync(join(root,'scripts/reading-quality-audit.mjs'),'utf8');
const first=source.indexOf('function observe('), last=source.indexOf('\nasync function withPage(',first);
assert.ok(first>=0 && last>first); const original=source.slice(first,last);
const {isDeliveredStatic}=await import(pathToFileURL(join(root,'scripts/lib/settled-requests.mjs')));
const responseOn='    page.on("response", update);', responseOff='      page.off("response", update);';
assert.ok(!original.includes(responseOn) && !original.includes(responseOff));
function make(patched) {
 let text=original;
 if(patched) { text=text.replace('      page.off("request", update);',`${responseOff}\n      page.off("request", update);`); text=text.replace('    page.on("request", update);',`${responseOn}\n    page.on("request", update);`); }
 const report={expectedPageErrors:[],pageErrors:[],pageErrorContexts:[],expectedConsole:[],console:[],requests:[],httpErrors:[]};
 const context=vm.createContext({isDeliveredStatic,report,base:'http://example.test',URL,Set,Map,Promise,Error,clearTimeout,setTimeout:(fn,ms,...args)=>setTimeout(fn,ms===10000?250:ms===500?25:ms,...args)});
 return {observe:vm.runInContext(`(${text})`,context),report};
}
function req(url='http://example.test/_next/static/chunks/a.js',type='script') {return {url:()=>url,resourceType:()=>type,headers:()=>({}),failure:()=>({errorText:'synthetic'})};}
function resp(r,status=200){return {url:()=>r.url(),status:()=>status};}
async function scenario(name,patched) {
 const {observe,report}=make(patched), page=new EventEmitter(), r=req();page.url=()=> 'http://example.test/';
 const quiet=observe(page,name,{phase:'draining'});
 if(name==='response-before-wait'){page.emit('request',r);page.emit('response',resp(r));}
 else if(name==='same-url-second-request'){const previous=req();page.emit('request',previous);page.emit('response',resp(previous));page.emit('requestfinished',previous);page.emit('request',r);}
 else page.emit('request',r);
 const started=Date.now();const result=quiet().then(()=>({ok:true}),e=>({ok:false,error:e.message}));
 if(name==='response-after-wait-no-finish'){await sleep(40);page.emit('response',resp(r));}
 if(name==='response-and-finished'){await sleep(40);page.emit('response',resp(r));page.emit('requestfinished',r);}
 if(name==='response-and-unrelated-event'){await sleep(40);page.emit('response',resp(r));page.emit('requestfinished',req('http://example.test/unrelated'));}
 const res=await result;return {name,patched,...res,elapsedMs:Date.now()-started,httpErrors:report.httpErrors};
}
const names=['never-responds','response-before-wait','response-after-wait-no-finish','response-and-finished','response-and-unrelated-event','same-url-second-request'];
const results=[];for(const patched of [false,true])for(const name of names)results.push(await scenario(name,patched));
const get=(name,p)=>results.find(x=>x.name===name && x.patched===p);
for(const p of [false,true]) {
 assert.equal(get('never-responds',p).ok,false);assert.match(get('never-responds',p).error,/chunks\/a\.js/);
 for(const n of ['response-before-wait','response-and-finished','response-and-unrelated-event','same-url-second-request'])assert.equal(get(n,p).ok,true,`${n} ${p}`);
}
assert.equal(get('response-after-wait-no-finish',false).ok,false);
assert.equal(get('response-after-wait-no-finish',false).error,'response-after-wait-no-finish: requests did not settle: ');
assert.equal(get('response-after-wait-no-finish',true).ok,true);
writeFileSync(out,JSON.stringify({root,node:process.version,timerMapping:{deadlineMs:250,quietMs:25},results},null,2));
console.log(JSON.stringify(results,null,2));
