// Independent controls for the real helper. Synthetic loopback, not SafariDriver/macOS.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';
const root = resolve(process.env.REPO_ROOT), out = resolve(process.env.OUTPUT_FILE);
const changed = process.env.EXPECT_NEW === 'yes', refTimer = process.env.EXPECT_REF === 'yes';
const path = join(root, 'scripts/lib/native-safari.mjs');
const { waitForStableNativeTarget: wait } = await import(pathToFileURL(path));
const target = { ready: true, width: 390, conditions: { fontsLoaded: true } };
const output = { root, node: process.version, tests: {} };
// Positive sensitivity: two prior ready readings and a third one delivered only
// AFTER the deadline; virtual clock isolates timing/order, not host performance.
let clock = 0, calls = 0;
const virtual = await wait(async () => { calls++; clock += 30; return target; }, { timeout: 75, now: () => clock, pause: async () => {} }).then(value => ({ pass: true, value }), error => ({ pass: false, message: error.message, diagnostics: error.nativeTargetDiagnostics }));
output.tests.virtualLateThird = { ...virtual, clock, calls };
assert.equal(virtual.pass, true); assert.equal(calls, 3); assert.equal(clock, 90);
// Real event loop: third read returns a resolved promise only after blocking past
// the deadline; timer cannot be armed until read() returns.
let actualCalls = 0; const startBlocking = performance.now();
const blocking = await wait(() => { actualCalls++; if (actualCalls === 3) { const until = performance.now() + 130; while (performance.now() < until) {} } return Promise.resolve(target); }, { timeout: 80, pause: async () => {} }).then(value => ({ pass: true, value }), error => ({ pass: false, message: error.message, diagnostics: error.nativeTargetDiagnostics }));
output.tests.blockingLateThird = { ...blocking, elapsedMs: Math.round(performance.now() - startBlocking), calls: actualCalls };
assert.equal(blocking.pass, true); assert.equal(actualCalls, 3); assert.ok(output.tests.blockingLateThird.elapsedMs >= 125);
// Third read schedules a quick asynchronous result but its callback blocks the
// loop past the deadline before resolving. Its promise microtask wins before an
// already-overdue deadline timer: the read() call itself returns promptly.
let asyncCalls = 0; const asyncStart = performance.now();
const lateAsync = await wait(() => { asyncCalls++; if (asyncCalls < 3) return Promise.resolve(target); return sleep(10).then(() => { const until = performance.now() + 130; while (performance.now() < until) {} return target; }); }, { timeout: 80, pause: async () => {} }).then(value => ({ pass: true, value }), error => ({ pass: false, message: error.message, diagnostics: error.nativeTargetDiagnostics }));
output.tests.asyncBlockedLateThird = { ...lateAsync, elapsedMs: Math.round(performance.now() - asyncStart), calls: asyncCalls };
assert.equal(lateAsync.pass, true); assert.equal(asyncCalls, 3); assert.ok(output.tests.asyncBlockedLateThird.elapsedMs >= 125);
// Positive control: without blocking the loop the new race expires the third
// read; old helper waits for the response and accepts it after the deadline.
let delayCalls = 0; const delayStart = performance.now();
const lateTimer = await wait(() => { delayCalls++; return delayCalls < 3 ? Promise.resolve(target) : sleep(160).then(() => target); }, { timeout: 70, pause: async () => {} }).then(value => ({ pass: true, value }), error => ({ pass: false, message: error.message, diagnostics: error.nativeTargetDiagnostics }));
output.tests.asyncTimerLateThird = { ...lateTimer, elapsedMs: Math.round(performance.now() - delayStart), calls: delayCalls };
assert.equal(delayCalls, 3); assert.equal(lateTimer.pass, !changed);
if (changed) assert.equal(lateTimer.diagnostics.expiredReads, 1);
// Loopback request has a 260ms response; settle budget 90ms. A referenced HTTP
// server keeps Node alive, like an actual active service. Detect in-flight work.
let pending = 0, complete = 0;
const server = createServer((req, res) => {
  if (req.url === '/diagnostic') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ pendingReads: pending })); return; }
  pending++; setTimeout(() => { complete++; pending--; res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(target)); }, 260);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/read`; let fetchFinished = false, fetchPromise;
const begin = performance.now();
const result = await wait(() => { fetchPromise = fetch(url).then(response => response.json()).finally(() => { fetchFinished = true; }); return fetchPromise; }, { timeout: 90, pause: async () => {} }).then(value => ({ pass: true, value }), error => ({ pass: false, message: error.message, diagnostics: error.nativeTargetDiagnostics }));
const atReturn = { elapsedMs: Math.round(performance.now() - begin), pending, complete, fetchFinished };
// The audit catch makes a subsequent diagnostic request. This models it with a
// second actual fetch, not a SafariDriver process or a claim about its queuing.
const diagnostic = await fetch(url.replace('/read', '/diagnostic')).then(response => response.json());
await fetchPromise; await new Promise(ok => server.close(ok));
output.tests.stalledHttp = { ...result, atReturn, diagnostic, after: { pending, complete, fetchFinished } };
assert.equal(result.pass, false); assert.equal(complete, 1);
if (changed) {
  assert.equal(result.diagnostics.expiredReads, 1); assert.equal(atReturn.pending, 1); assert.equal(atReturn.fetchFinished, false); assert.equal(diagnostic.pendingReads, 1); assert.ok(atReturn.elapsedMs < 230);
} else { assert.equal(atReturn.pending, 0); assert.equal(atReturn.fetchFinished, true); assert.equal(diagnostic.pendingReads, 0); assert.ok(atReturn.elapsedMs >= 230); }
// Each script has an otherwise empty event loop. An unref-only deadline does not
// keep the process alive; compare child status, not with a live simulator.
const source = `import { waitForStableNativeTarget } from ${JSON.stringify(pathToFileURL(path).href)};\ntry { await waitForStableNativeTarget(() => new Promise(() => {}), {timeout: 80}); console.log('CAUGHT: NO'); } catch(e) { console.log('CAUGHT: '+e.message); }`;
const child = spawnSync(process.execPath, ['--input-type=module', '-e', source], { encoding: 'utf8', timeout: 1000 });
output.tests.noRefProcess = { status: child.status, signal: child.signal, error: child.error?.message, stdout: child.stdout, stderr: child.stderr };
// Ref'd budget must keep a no-handle process alive until it reports failure.
if (refTimer) { assert.equal(child.status, 0); assert.match(child.stdout, /CAUGHT: Native target did not settle/); }
else { assert.equal(child.status, 13); assert.doesNotMatch(child.stdout, /CAUGHT/); }
// Immediate async rejection must remain fatal; new carries structured context.
const rejected = await wait(() => Promise.reject(new Error('synthetic read abort')), { timeout: 500 }).then(() => ({ pass: true }), e => ({ pass: false, message: e.message, diagnostics: e.nativeTargetDiagnostics }));
output.tests.readRejection = rejected; assert.equal(rejected.pass, false); assert.match(rejected.message, /synthetic read abort/);
if (changed) assert.equal(rejected.diagnostics.lastReadError, 'synthetic read abort');
writeFileSync(out, JSON.stringify(output, null, 2)); console.log(JSON.stringify(output, null, 2));
