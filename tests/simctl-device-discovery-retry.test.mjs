import test from "node:test";
import assert from "node:assert/strict";
import { listDevicesWithRetry } from "../scripts/lib/simctl-devices.mjs";

// Measured on run 48520480164 (Native iOS Safari, 30bd785): a cold runner gave
// `spawnSync xcrun ETIMEDOUT` on `simctl list devices` and the whole native job
// died. The command is read-only, so one timeout is worth one retry.

const DEVICES = JSON.stringify({ devices: { "com.apple.CoreSimulator.SimRuntime.iOS-26-4": [] } });

function timeoutError() {
  const error = new Error("spawnSync xcrun ETIMEDOUT");
  error.code = "ETIMEDOUT";
  return error;
}

test("a cold-start timeout is retried once and reported as a recovery", () => {
  const calls = [];
  const result = listDevicesWithRetry({ run: (...args) => {
    calls.push(args);
    if (calls.length === 1) throw timeoutError();
    return DEVICES;
  }});
  assert.equal(calls.length, 2, "the timeout must be retried exactly once");
  assert.equal(result.attempts, 2);
  assert.equal(result.recoveredFromTimeout, true,
    "a retry that succeeded must still report that the first attempt timed out");
  assert.deepEqual(result.devices, JSON.parse(DEVICES));
});

test("a first-attempt success is not retried and claims no recovery", () => {
  let calls = 0;
  const result = listDevicesWithRetry({ run: () => { calls += 1; return DEVICES; } });
  assert.equal(calls, 1, "a clean call must not be repeated");
  assert.equal(result.attempts, 1);
  assert.equal(result.recoveredFromTimeout, false);
});

test("two timeouts in a row still fail - the retry is not an infinite green", () => {
  let calls = 0;
  assert.throws(() => listDevicesWithRetry({ run: () => { calls += 1; throw timeoutError(); } }),
    error => {
      assert.equal(error.code, "ETIMEDOUT");
      assert.equal(error.deviceDiscovery.attempts, 2);
      assert.deepEqual(error.deviceDiscovery.attemptTimings.map(entry => entry.timedOut), [true, true]);
      return true;
    });
  assert.equal(calls, 2, "exactly two attempts, no more");
});

test("a non-timeout failure is never retried", () => {
  let calls = 0;
  assert.throws(() => listDevicesWithRetry({ run: () => {
    calls += 1;
    const error = new Error("xcrun: command not found");
    error.code = "ENOENT";
    throw error;
  }}), error => error.code === "ENOENT");
  assert.equal(calls, 1, "a real failure must surface immediately, not be retried");
});

test("the command is the read-only device list, bounded", () => {
  const calls = [];
  listDevicesWithRetry({ run: (...args) => { calls.push(args); return DEVICES; }, timeout: 12345 });
  const [command, args, options] = calls[0];
  assert.equal(command, "xcrun");
  assert.deepEqual(args, ["simctl", "list", "devices", "available", "-j"]);
  assert.equal(options.timeout, 12345, "the call must stay bounded");
  assert.equal(options.maxBuffer, 4 * 1024 * 1024);
});
