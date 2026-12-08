// Isolated exact file A/B. Node 24; first arg = absolute evidence-review.ts, second = base|patched.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const [file,mode]=process.argv.slice(2);assert.ok(file);assert.ok(['base','patched'].includes(mode));
const {reviewBasis}=await import(pathToFileURL(resolve(file)));
const output=[];
for(const [status,frames] of [['UNREVIEWED',[]],['constructor',[]],['toString',[{frameTimeSeconds:42}]],['VISUAL_CONFIRMED',[{frameTimeSeconds:42}]],['TRANSCRIPT_CONFIRMED',[{frameTimeSeconds:42}]]]){
 let value,error=null;try{value=reviewBasis({status,frames},42)}catch(e){error=String(e.message)}
 const r={status,frameCount:frames.length,returned:value!==undefined,materialType:typeof value?.material,outcomeType:typeof value?.outcome,value:value??null,error};output.push(r);
 if(['UNREVIEWED','constructor','toString'].includes(status)){
  if(mode==='patched')assert.match(error,/status must name a recorded ledger result/);
  else assert.equal(error,null);
 }else{
  assert.equal(error,null);assert.equal(value.outcome,status==='VISUAL_CONFIRMED'?'seen':'subtitle');
  assert.equal(value.material,status==='VISUAL_CONFIRMED'?'frames':'subtitle-track');
  assert.deepEqual(value.unrecorded,['reviewer','date']);
 }
}
console.log(JSON.stringify({mode,output},null,2));
