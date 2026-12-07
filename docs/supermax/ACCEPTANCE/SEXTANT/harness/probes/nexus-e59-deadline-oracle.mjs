// Mutation-sensitivity oracle for settle-after-deadline, not a candidate fix.
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
const { waitForStableNativeTarget: wait } = await import(pathToFileURL(join(resolve(process.env.REPO_ROOT), 'scripts/lib/native-safari.mjs')));
const lateMustReject = process.env.EXPECT_LATE === 'reject', target = { ready: true };
let clock = 0, calls = 0;
const virtual = await wait(async () => { calls++; clock += 30; return target; }, { timeout: 75, now: () => clock, pause: async () => {} }).then(() => 'accepted', () => 'rejected');
let actualCalls = 0; const started = performance.now();
const actual = await wait(() => { actualCalls++; if (actualCalls < 3) return Promise.resolve(target); return sleep(10).then(() => { const end = performance.now() + 130; while (performance.now() < end) {} return target; }); }, { timeout: 80, pause: async () => {} }).then(() => 'accepted', () => 'rejected');
const elapsed = Math.round(performance.now() - started);
console.log(JSON.stringify({virtual, virtualClock:clock, calls, actual, elapsed, actualCalls}));
assert.equal(calls, 3); assert.equal(actualCalls, 3); assert.equal(virtual, lateMustReject ? 'rejected' : 'accepted');
assert.equal(actual, lateMustReject ? 'rejected' : 'accepted'); assert.ok(elapsed >= 125);
