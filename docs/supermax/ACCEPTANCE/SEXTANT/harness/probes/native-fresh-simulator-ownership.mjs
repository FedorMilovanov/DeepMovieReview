// Independent mock-only simulator lifecycle witness. No Apple or OS commands run.
// MODULE_PATH must name the exact helper under test; VARIANT is base or after.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const {withFreshGestureSimulator}=await import(pathToFileURL(process.env.MODULE_PATH));
const variant=process.env.VARIANT; assert.ok(['base','after'].includes(variant));
const original={udid:'11111111-1111-4111-8111-111111111111',deviceTypeIdentifier:'com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro',runtime:'com.apple.CoreSimulator.SimRuntime.iOS-26-5',physicalDevice:false};
const created='22222222-2222-4222-8222-222222222222';
const scenarios=['success','already-shutdown','shutdown-denied','both-quit-commands-fail','warmup-failure','cleanup-delete-failure','not-ci'];
const results=[];
for(const scenario of scenarios){
 const calls=[],diagnostics=[];let actions=0;
 function run(command,args,options){
  calls.push({command,args,timeout:options?.timeout});
  if(scenario==='both-quit-commands-fail' && (command==='osascript'||command==='killall'))throw new Error(`synthetic ${command} denied`);
  if(command==='xcrun'&&args[0]==='simctl'){
   if(args[1]==='shutdown'&&args[2]===original.udid&&scenario==='already-shutdown')throw new Error('Unable to shutdown device in current state: Shutdown');
   if(args[1]==='shutdown'&&args[2]===original.udid&&scenario==='shutdown-denied')throw new Error('synthetic permission denied');
   if(args[1]==='create')return created;
   if(args[1]==='launch'&&scenario==='warmup-failure')throw new Error('synthetic warmup failure');
   if(args[1]==='list')return JSON.stringify({devices:{runtime:[{udid:created,state:'Booted'}]}});
   if(args[1]==='spawn')return 'com.apple.mobilesafari';
   if(args[1]==='delete'&&scenario==='cleanup-delete-failure')throw new Error('synthetic delete failure');
  }
  return '';
 }
 let outcome,error;try{outcome=await withFreshGestureSimulator({original,simulatorApp:'/Applications/Xcode.app/Simulator.app',ci:scenario!=='not-ci',diagnostic:x=>diagnostics.push(x)},async d=>{actions++;assert.equal(d.udid,created);return 'action-ok'}, {run});}catch(e){error={name:e.name,message:e.message}}
 const r={scenario,outcome:outcome??null,error:error??null,actions,calls,diagnostics};results.push(r);
 const count=(cmd,sub)=>calls.filter(x=>x.command===cmd&&(!sub||x.args[1]===sub)).length;
 if(scenario==='success'){assert.equal(outcome,'action-ok');assert.equal(actions,1);assert.equal(count('xcrun','create'),1);assert.equal(count('xcrun','delete'),1);assert.equal(count('osascript'),variant==='after'?2:0)}
 if(scenario==='already-shutdown'){if(variant==='after'){assert.equal(outcome,'action-ok');assert.equal(actions,1)}else{assert.match(error.message,/current state: Shutdown/);assert.equal(actions,0);assert.equal(count('xcrun','create'),0)}}
 if(scenario==='shutdown-denied'){assert.match(error.message,/permission denied/);assert.equal(actions,0);assert.equal(count('xcrun','create'),0)}
 if(scenario==='both-quit-commands-fail'){assert.equal(outcome,'action-ok');assert.equal(actions,1);assert.equal(count('killall'),variant==='after'?2:0);assert.equal(count('osascript'),variant==='after'?2:0)}
 if(scenario==='warmup-failure'){assert.match(error.message,/warmup failure/);assert.equal(actions,0);assert.equal(count('xcrun','delete'),1);if(variant==='after')assert.equal(diagnostics.find(x=>x.phase==='native-safari-warmup').deviceState,'Booted')}
 if(scenario==='cleanup-delete-failure'){assert.match(error.message,/delete failure/);assert.equal(actions,1);assert.equal(count('xcrun','delete'),variant==='after'?3:1)}
 if(scenario==='not-ci'){assert.ok(error);assert.equal(calls.length,0);assert.equal(actions,0)}
}
console.log(JSON.stringify({variant,results},null,2));
