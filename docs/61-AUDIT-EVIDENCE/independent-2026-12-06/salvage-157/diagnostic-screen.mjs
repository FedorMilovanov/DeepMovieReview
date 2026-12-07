// Exact candidate vs candidate + native-diagnostic-only.patch. No Safari process starts.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
assert.equal(process.argv.length, 4);
const modules = await Promise.all(process.argv.slice(2).map(root => import(pathToFileURL(resolve(root,'scripts/lib/native-safari.mjs')).href)));
const cases = {
  stable: () => ({ready:true,conditions:{fontsLoaded:true}}),
  unready: () => ({ready:false,conditions:{fontsLoaded:false},privateText:'DO-NOT-LOG'}),
  changing: n => ({ready:true,scrollY:n}),
  alternating: n => ({ready:n % 2 === 0}),
  malformed: () => null,
};
const rows = [];
for (const [name, sample] of Object.entries(cases)) {
  const runs = [];
  for (const mod of modules) {
    let time = 0, reads = 0;
    try {
      const value = await mod.waitForStableNativeTarget(async()=>sample(++reads), {timeout:50,now:()=>time,pause:async()=>{time+=10;}});
      runs.push({value,reads,time});
    } catch (error) {
      assert.doesNotMatch(error.message, /DO-NOT-LOG/);
      runs.push({diagnostics:error.nativeTargetDiagnostics,reads,time,message:error.message});
    }
  }
  const [{message:before,...a},{message:after,...b}] = runs;
  assert.deepEqual(a,b,'diagnostic-only patch must not change reads, timeout, readiness, or structured receipts');
  if (name === 'stable') { assert.equal(a.reads,3); assert.ok(a.value); }
  else { assert.ok(a.diagnostics); assert.equal(before,'Native target did not settle or remained occluded'); assert.match(after,/obs=5/); assert.equal(a.reads,5); }
  rows.push({name,before:runs[0],after:runs[1]});
}
// No observations: keep the existing error, no undefined-object dereference.
for (const mod of modules) await assert.rejects(mod.waitForStableNativeTarget(()=>assert.fail('must not read'),{timeout:0,now:()=>0}), /Native target did not settle or remained occluded/);
// Check unchanged default timeout using a fake clock, not wall-clock waiting.
for (const mod of modules) {
  let time=0;
  await assert.rejects(mod.waitForStableNativeTarget(async()=>({ready:false}),{now:()=>time,pause:async()=>{time+=15000;}}), error=>error.nativeTargetDiagnostics.timeoutMs === 45000 && error.nativeTargetDiagnostics.observations === 3);
}
console.log(JSON.stringify({kind:'diagnostic-only-A/B',cases:rows,zeroObservations:'PASS',unchangedDefault45000:'PASS'},null,2));
