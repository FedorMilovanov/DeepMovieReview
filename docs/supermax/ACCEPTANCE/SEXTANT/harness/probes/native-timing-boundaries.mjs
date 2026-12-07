// Virtual-time only: never invokes SafariDriver or xcrun.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const safari=await import(pathToFileURL(process.env.SAFARI_MODULE));
let clock=0,reads=0;const stable={ready:true,rect:{x:1,y:2,width:30,height:40}};
const value=await safari.waitForStableNativeTarget(async()=>{reads++;clock+=30000;return stable}, {timeout:75000,now:()=>clock,pause:async()=>{}});
assert.equal(reads,3);assert.equal(clock,90000);assert.deepEqual(value,stable);
const result={settled:{configuredMs:75000,readDurationMs:30000,reads,elapsedVirtualMs:clock,result:'success'}};
if(process.env.FRESH_MODULE){
 const {probeWarmupState}=await import(pathToFileURL(process.env.FRESH_MODULE));let virtualMs=0;const commands=[];const udid='22222222-2222-4222-8222-222222222222';
 const probe=probeWarmupState((command,args,options)=>{commands.push({command,args,timeout:options.timeout});virtualMs+=14900;if(args[1]==='list')return JSON.stringify({devices:{runtime:[{udid,state:'Booted'}]}});if(args[1]==='spawn')throw new Error('synthetic process timeout');throw Error('unexpected command')},udid);
 assert.equal(virtualMs,29800);assert.equal(probe.deviceState,'Booted');assert.match(probe.probeError,/synthetic process timeout/);assert.deepEqual(commands.map(x=>x.timeout),[15000,15000]);
 result.warmup={commands,elapsedVirtualMs:virtualMs,probe};
}
console.log(JSON.stringify(result,null,2));
