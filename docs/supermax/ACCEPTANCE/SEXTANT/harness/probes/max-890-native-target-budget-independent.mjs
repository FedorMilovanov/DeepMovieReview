// Independent synthetic controls for the exact candidate helper; no Simulator or product edits.
// node max-890-native-target-budget-independent.mjs /absolute/path/to/exact-890
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const root = process.argv[2];
assert.ok(root, 'pass exact candidate root');
const { waitForStableNativeTarget } = await import(pathToFileURL(resolve(root, 'scripts/lib/native-safari.mjs')));
const out = { scope: 'synthetic helper only; no real Safari/Simulator', cases: [] };
const ready = { ready: true, conditions: { documentComplete: true, fontsLoaded: true, elementPresent: true, visibleRect: true, hitContained: true } };
let clock = 0, reads = 0;
let result = await waitForStableNativeTarget(async () => { reads++; clock += 6000; return ready; }, { now: () => clock, pause: async () => { clock += 100; }, timeout: 45000 });
assert.deepEqual(result, ready); assert.equal(reads, 3); assert.equal(clock, 18200);
out.cases.push({ name: 'stable observations inside deadline', result: 'returned', elapsedMs: clock, reads });
clock = 0; reads = 0;
result = await waitForStableNativeTarget(async () => { reads++; clock += 16000; return ready; }, { now: () => clock, pause: async () => { clock += 100; }, timeout: 45000 });
assert.deepEqual(result, ready); assert.equal(reads, 3); assert.equal(clock, 48200);
out.cases.push({ name: 'third stable observation returns after deadline', result: 'returned', elapsedMs: clock, reads });
clock = 0; reads = 0;
await assert.rejects(waitForStableNativeTarget(async () => { reads++; clock += 60000; return { ready: false }; }, { now: () => clock, pause: async () => { clock += 100; }, timeout: 45000 }), error => {
  assert.equal(error.nativeTargetDiagnostics.timeoutMs, 45000); assert.equal(error.nativeTargetDiagnostics.elapsedMs, 60100); assert.equal(error.nativeTargetDiagnostics.observations, 1); return true;
});
out.cases.push({ name: 'slow not-ready observation crosses deadline', result: 'rejects after read and pause', elapsedMs: clock, reads });
clock = 0;
await assert.rejects(waitForStableNativeTarget(async () => { clock += 60000; throw new Error('simulated transport failure'); }, { now: () => clock, pause: async () => { clock += 100; }, timeout: 45000 }), error => {
  assert.match(error.message, /simulated transport failure/); assert.equal(error.nativeTargetDiagnostics, undefined); return true;
});
out.cases.push({ name: 'transport error', result: 'original error propagated without nativeTargetDiagnostics', elapsedMs: clock });
const start = performance.now();
const pending = waitForStableNativeTarget(async () => { await sleep(150); return { ready: false }; }, { timeout: 30 });
const observed = pending.then(() => ({ outcome: 'returned' }), error => ({ outcome: 'rejected', elapsedMs: Math.round(performance.now() - start), reportedElapsedMs: error.nativeTargetDiagnostics?.elapsedMs }));
const first = await Promise.race([observed, sleep(75).then(() => ({ outcome: 'still pending at 75ms' }))]);
assert.equal(first.outcome, 'still pending at 75ms');
const final = await observed; assert.equal(final.outcome, 'rejected'); assert.ok(final.elapsedMs >= 150); assert.ok(final.reportedElapsedMs >= 150);
out.cases.push({ name: 'real timer, 150ms read vs 30ms helper timeout', first, final });
console.log(JSON.stringify(out, null, 2));
