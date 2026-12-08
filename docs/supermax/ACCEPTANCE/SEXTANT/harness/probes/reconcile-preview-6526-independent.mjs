// Isolated local HTTP witness for exact reconcile 6526f11; no deployment claim.
// Usage: node reconcile-preview-6526-independent.mjs PORT build-on|build-off runtime-on|runtime-off
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [port,build,runtime]=process.argv.slice(2);
assert(['build-on','build-off'].includes(build));assert(['runtime-on','runtime-off'].includes(runtime));
const buildOn=build==='build-on',runtimeOn=runtime==='runtime-on';
for(const path of ['/','/films','/films/the-truman-show','/films/the-fast-and-the-furious','/films/the-fast-and-the-furious/making']){
 const res=await fetch(`http://127.0.0.1:${port}${path}`,{redirect:'manual',headers:{accept:'text/html'}});
 const body=await res.text();const scripts=[...body.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
 const markup=body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 const flight=scripts.filter(s=>s.includes('self.__next_f.push')).join('\n');
 const r={build,runtime,path,status:res.status,location:res.headers.get('location'),sha256:createHash('sha256').update(body).digest('hex'),publishedMarkup:markup.includes('Шоу Трумана'),draftMarkup:markup.includes('Форсаж'),draftFlight:flight.includes('the-fast-and-the-furious')};
 console.log(JSON.stringify(r));
 if(path==='/'||path==='/films'){
  assert.equal(r.status,200);assert.equal(r.publishedMarkup,true);
  const expected=path==='/'?buildOn:runtimeOn;
  assert.equal(r.draftMarkup,expected,`${build}/${runtime}/${path} markup`);
  assert.equal(r.draftFlight,expected,`${build}/${runtime}/${path} Flight`);
 }else if(path==='/films/the-truman-show'){assert.equal(r.status,200);assert.equal(r.publishedMarkup,true);}
 else if(path==='/films/the-fast-and-the-furious'){assert.equal(r.status,runtimeOn?200:404);assert.equal(r.draftMarkup,runtimeOn);}
 else assert.equal(r.status,404); // no draft dossier in this dataset, not a reverse-flag failure
}
