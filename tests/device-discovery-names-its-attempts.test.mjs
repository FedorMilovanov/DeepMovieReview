import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listDevicesWithRetry } from "../scripts/lib/simctl-devices.mjs";

// Measured on run 48643009482 (head c5682bf), job Native iOS Safari:
//
//   spawnSync xcrun ETIMEDOUT  at listDevicesWithRetry (simctl-devices.mjs:21)
//
// That is all the annotation said. The retry already existed, so the useful
// question - did the first attempt time out and the retry also time out, or did
// this fail immediately - could not be answered from the failure. The timings
// had been collected into error.deviceDiscovery and, like every other
// `{ cause }` here, were never printed because the annotation shows
// error.message.
//
// Separately, ios-safari-audit assigned report.deviceDiscoveryTiming from the
// return value, so the run that most needs a timing record - both attempts
// timing out - recorded nothing at all.

const AUDIT = readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8");

function timeoutError() {
  const error = new Error("spawnSync xcrun ETIMEDOUT");
  error.code = "ETIMEDOUT";
  return error;
}

test("a discovery failure names every attempt in its message", () => {
  let calls = 0;
  const run = () => { calls += 1; throw timeoutError(); };
  const error = (() => {
    try { listDevicesWithRetry({ run, timeout: 30000, attempts: 2 }); return null; } catch (e) { return e; }
  })();
  assert.ok(error, "the call must reject once attempts are exhausted");
  assert.equal(calls, 2, "the read-only command is still retried exactly once");
  assert.match(error.message, /device discovery: 2 attempts of 2/,
    "the message must say how many attempts were spent");
  assert.match(error.message, /#1 timeout/, "and that the first attempt timed out");
  assert.match(error.message, /#2 timeout/, "and that the retry did too");
  assert.match(error.message, /after \d+ ms/, "with the time each attempt took");
});

test("the structured record is still attached for programmatic readers", () => {
  const run = () => { throw timeoutError(); };
  const error = (() => {
    try { listDevicesWithRetry({ run, attempts: 2 }); return null; } catch (e) { return e; }
  })();
  assert.equal(error.deviceDiscovery.attempts, 2);
  assert.equal(error.deviceDiscovery.attemptTimings.length, 2);
  assert.ok(error.deviceDiscovery.attemptTimings.every(entry => entry.timedOut));
});

test("a non-timeout failure is still not retried, and still names its code", () => {
  let calls = 0;
  const run = () => {
    calls += 1;
    const error = new Error("simctl is not installed");
    error.code = "ENOENT";
    throw error;
  };
  const error = (() => {
    try { listDevicesWithRetry({ run, attempts: 5 }); return null; } catch (e) { return e; }
  })();
  assert.equal(calls, 1, "a missing binary is a real failure, not a cold daemon");
  assert.match(error.message, /ENOENT/, "the code must reach the message");
  assert.match(error.message, /1 attempt of 5/);
});

test("a recovery on the second attempt is still reported, not hidden", () => {
  let calls = 0;
  const run = () => {
    calls += 1;
    if (calls === 1) throw timeoutError();
    return JSON.stringify({ devices: { "com.apple.CoreSimulator.SimRuntime.iOS-26-4": [] } });
  };
  const result = listDevicesWithRetry({ run, attempts: 2 });
  assert.equal(result.attempts, 2);
  assert.equal(result.recoveredFromTimeout, true, "a run that only worked on retry is a fact about the runner");
  assert.equal(result.attemptTimings[0].timedOut, true);
});

test("a successful first attempt reports no recovery", () => {
  const run = () => JSON.stringify({ devices: {} });
  const result = listDevicesWithRetry({ run, attempts: 2 });
  assert.equal(result.attempts, 1);
  assert.equal(result.recoveredFromTimeout, false);
});

test("the audit records discovery timings even when discovery fails", () => {
  // The assignment used to sit after the call, so the failure path recorded
  // nothing. Guard the try/catch that now surrounds it.
  // The non-greedy `}` stopped at the first closing brace, which is the end of
  // the try block, not the end of the statement - so the catch never matched.
  // Anchor on the catch clause instead.
  const block = /let discovery;\s*try \{([\s\S]*?)\} catch \(error\) \{([\s\S]*?)\n  \}/.exec(AUDIT);
  assert.ok(block, "the discovery call must be guarded so the report survives a failure");
  assert.match(block[2], /report\.deviceDiscoveryTiming\s*=/, "the failure path must record the timing");
  assert.match(block[2], /error\.deviceDiscovery/, "and carry what the retry loop collected");
  assert.match(block[2], /throw error/, "the failure must still propagate; this records, it does not swallow");
});

test("a successful discovery is marked as not failed", () => {
  assert.match(AUDIT, /failed: false/, "the success record must be distinguishable from the failure record");
  assert.match(AUDIT, /failed: true/, "and the failure record too");
});

// --- the timeout floor, measured rather than guessed ------------------------

import { SIMCTL_LIST_TIMEOUT_MS } from "../scripts/lib/simctl-devices.mjs";

const FRESH_SIM = readFileSync(new URL("../scripts/lib/ios-fresh-simulator.mjs", import.meta.url), "utf8");

test("device discovery is not the most tightly bounded simctl call in the job", () => {
  // Run 48643009482: both 30 s attempts expired, the step died after 66 s having
  // discovered nothing, while the same job gives `simctl bootstatus` 480 s and
  // `simctl shutdown/create/boot` 120 s. A read-only list should not be the
  // least patient call in a job that boots a Simulator.
  const timeouts = [...FRESH_SIM.matchAll(/simctl[^\n]*timeout:\s*(\d+)/g)].map(m => Number(m[1]));
  assert.ok(timeouts.length >= 2, "the sibling simctl calls must still carry explicit bounds");
  const smallestSibling = Math.min(...timeouts);
  assert.ok(SIMCTL_LIST_TIMEOUT_MS >= smallestSibling,
    `discovery is bounded at ${SIMCTL_LIST_TIMEOUT_MS} ms but a heavier simctl call gets ${smallestSibling} ms`);
});

test("the discovery budget is still finite and still retried", () => {
  // Raising the floor must not turn into an unbounded wait: two attempts and a
  // real deadline, so a daemon that never answers still fails the step.
  assert.ok(Number.isFinite(SIMCTL_LIST_TIMEOUT_MS) && SIMCTL_LIST_TIMEOUT_MS <= 300000,
    "a hung call must still be bounded");
  const source = readFileSync(new URL("../scripts/lib/simctl-devices.mjs", import.meta.url), "utf8");
  assert.match(source, /attempts\s*=\s*2\b/, "the retry must stay; one cold start should not need a re-run");
});

test("the audit reports the timeout it actually used, not a copy of the number", () => {
  assert.match(AUDIT, /timeoutMs:\s*SIMCTL_LIST_TIMEOUT_MS/,
    "a hardcoded 30000 in the report would silently disagree with the call");
  assert.doesNotMatch(AUDIT, /timeoutMs:\s*30000/,
    "the report must not keep a stale copy of the timeout");
});
