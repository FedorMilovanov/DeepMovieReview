// Copy an actual synthetic mixed-capture artifact. Change only its attempt
// metadata in disposable directories; compare the exact two inspector CLIs.
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const fixture=resolve(process.env.FIXTURE),out=resolve(process.env.OUTPUT_DIR),roots={prism:resolve(process.env.PRISM_ROOT),spectrum:resolve(process.env.SPECTRUM_ROOT)};
const results=[];mkdirSync(out,{recursive:true});
for(const [name,mutate] of [
 ['original',()=>{}],['empty-leaks',a=>a.leakedBoxIds=[]],['defective-box-only',a=>a.leakedBoxIds=[0]],['unknown-box',a=>a.leakedBoxIds=[999]],['missing-leaks',a=>delete a.leakedBoxIds],['error-set',a=>a.error={name:'Error',message:'controlled error'}],['bad-status',a=>a.status='background-validation-error']]){
 const dir=join(out,name);cpSync(fixture,dir,{recursive:true,force:true});const manifestFile=join(dir,'trial-0-capture.json'),m=JSON.parse(readFileSync(manifestFile,'utf8'));assert.equal(m.captureAttempts.length,1);mutate(m.captureAttempts[0]);writeFileSync(manifestFile,JSON.stringify(m,null,2));
 for(const [variant,root] of Object.entries(roots)){
  const p=spawnSync(process.execPath,[join(root,'scripts/inspect-rendered-contrast-capture.mjs'),dir],{encoding:'utf8',timeout:10000});assert.equal(p.error,undefined);const report=JSON.parse(p.stdout),c=report.captures[0];
  const row={name,variant,status:p.status,summary:report.summary,integrity:c.captureIntegrityPassed,attemptsPassed:c.captureAttemptsPassed,attempt:c.captureAttempts[0]};results.push(row);
  assert.equal(c.attemptSampledNonOpaquePixels,1);if(variant==='spectrum')assert.equal(p.status,1,name);
  else if(['original','empty-leaks','defective-box-only','unknown-box'].includes(name)){assert.equal(p.status,0,name);assert.equal(c.captureIntegrityPassed,true);}
  else {assert.equal(p.status,1,name);assert.equal(c.captureIntegrityPassed,false);}
 }
}
writeFileSync(join(out,'results.json'),JSON.stringify({node:process.version,fixture,results},null,2));for(const r of results)console.log(JSON.stringify({name:r.name,variant:r.variant,status:r.status,integrity:r.integrity,attemptsPassed:r.attemptsPassed,leakedBoxIds:r.attempt.leakedBoxIds,alpha:r.attempt.sampledNonOpaquePixels}));
