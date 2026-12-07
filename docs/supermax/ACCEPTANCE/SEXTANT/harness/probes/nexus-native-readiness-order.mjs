// Local-only server readiness/order witness. No Apple tools, browser, real app or external network.
import assert from 'node:assert/strict';import http from 'node:http';import {once} from 'node:events';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const variant=process.env.VARIANT;assert.ok(['base','after','reordered-control'].includes(variant));
const mod=await import(pathToFileURL(process.env.MODULE_PATH));const base='http://127.0.0.1:3213';const realFetch=globalThis.fetch;let requests=[],serverMode='normal';
globalThis.fetch=async (url,options)=>{const path=new URL(url).pathname+new URL(url).search;requests.push(path);return realFetch(url,options)};
const server=http.createServer((req,res)=>{const url=new URL(req.url,base);if(url.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<html><body>test root</body></html>');return}if(url.pathname==='/films/the-truman-show'){
 if(serverMode==='article-503'){res.writeHead(503,{'content-type':'text/html'});res.end('<html><body>synthetic article unavailable</body></html>');return}const full=url.searchParams.get('spoilers')==='full';res.writeHead(200,{'content-type':'text/html'});res.end('<html><body><section class="articleSection" id="safe"></section>'+(full?'<section class="articleSection" id="ending"></section>':'')+'</body></html>');return}
 res.writeHead(503,{'content-type':'text/html'});res.end('<html><body>synthetic route unavailable</body></html>')});
const results=[];let listening=false;
async function run(label){const dir=mkdtempSync(join(tmpdir(),'sextant-readiness-')),report={failures:[]};let error;
 try{await mod.runNativeGestureXCTest({device:{udid:'11111111-1111-4111-8111-111111111111'},directory:dir,report,evidence:{actions:[],screenshots:[]}})}catch(e){error={message:e.message,cause:e.cause?.message??null}}
 finally{rmSync(dir,{recursive:true,force:true})}
 return {label,phase:report.phase,error,requests:[...requests]};
}
try{
 const ready=new Promise((resolve,reject)=>{server.once('error',reject);setTimeout(()=>server.listen(3213,'127.0.0.1',()=>{listening=true;resolve()}),800)});
 requests=[];const delayed=await run('server-starts-later');assert.match(delayed.error.message,/Native HTML baseline failed/);
 if(variant==='reordered-control'){assert.equal(delayed.phase,'fetching native menu route marker baselines');assert.equal(delayed.requests[0],'/');assert.ok(delayed.requests.filter(x=>x==='/').length>1);assert.ok(delayed.requests.includes('/films'));assert.match(delayed.error.cause,/503/)}
 else{assert.equal(delayed.phase,'fetching independent FULL and NONE HTML baselines');assert.equal(delayed.requests.length,2);assert.ok(delayed.requests.every(x=>x.startsWith('/films/the-truman-show')));assert.ok(!delayed.requests.includes('/'))}results.push(delayed);
 let barrierControl={available:typeof mod.waitForNativeServer==='function'};
 if(barrierControl.available){let count=0;await mod.waitForNativeServer(base,{request:async(...args)=>{count++;return realFetch(...args)},attempts:30,timeoutMs:1000,pause:()=>new Promise(r=>setTimeout(r,50))});barrierControl.attempts=count;assert.ok(count>=1);if(variant==='after')assert.ok(count>1)}
 await ready;const root=await realFetch(base+'/');barrierControl.eventualRootStatus=root.status;assert.equal(root.status,200);results.push({label:'barrier-positive-control',...barrierControl});
 requests=[];const available=await run('article-ready-but-marker-503');assert.match(available.error.message,/Native HTML baseline failed/);
 const prefix=variant==='reordered-control'?['/','/films/the-truman-show?spoilers=full','/films/the-truman-show']:['/films/the-truman-show?spoilers=full','/films/the-truman-show'];assert.deepEqual(available.requests.slice(0,prefix.length),prefix);
 if(variant==='after'){assert.equal(available.requests[2],'/');assert.equal(available.phase,'fetching native menu route marker baselines')}else if(variant==='base')assert.ok(!available.requests.includes('/'));
 assert.ok(available.requests.some(x=>x==='/films'));results.push(available);
 serverMode='article-503';requests=[];const badArticle=await run('root-ready-but-article-503');assert.equal(badArticle.phase,'fetching independent FULL and NONE HTML baselines');assert.match(badArticle.error.cause,/503/);if(variant==='reordered-control')assert.equal(badArticle.requests[0],'/');else assert.ok(!badArticle.requests.includes('/'));results.push(badArticle);
 if(variant!=='base'){
  let attempts=0,pauses=0,err;try{await mod.waitForNativeServer(base,{request:async()=>{attempts++;return {ok:false,status:503}},attempts:3,pause:async()=>{pauses++}})}catch(e){err=e}
  assert.equal(attempts,3);assert.equal(pauses,3);assert.match(err.message,/never became ready/);assert.match(err.cause.message,/503/);results.push({label:'standalone-503-control',attempts,pauses,error:err.message,cause:err.cause.message});
 }
 console.log(JSON.stringify({variant,results},null,2));
}finally{globalThis.fetch=realFetch;if(listening){server.close();await once(server,'close')}}
