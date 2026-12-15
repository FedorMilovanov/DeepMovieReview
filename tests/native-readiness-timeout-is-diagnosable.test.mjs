import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { waitForStableNativeTarget } from "../scripts/lib/native-safari.mjs";

// Run 48541813986 (Native iOS Safari, 5e09ae3) reported only
//   SafariDriver POST /execute/sync: The operation was aborted due to timeout
// at native-safari.mjs:142, from waitForStableNativeTarget. The loop had already
// collected observations, but a read that threw escaped untouched: no route, no
// elapsed time, no observation count. The samples were written into
// summary.json, a 326 MB artifact this sandbox cannot open.
//
// The distinction the operator needs is "the first read never came back" versus
// "the reads came back and the layout never settled". Those are different bugs.

const SOURCE = readFileSync(new URL("../scripts/lib/native-safari.mjs", import.meta.url), "utf8");
const AUDIT = readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8");

test("a read that throws carries the loop's progress with it", async () => {
  let clock = 0;
  const driverError = new Error("SafariDriver POST /execute/sync: The operation was aborted due to timeout");
  await assert.rejects(
    () => waitForStableNativeTarget(async () => { throw driverError; },
      { now: () => clock, pause: async () => {} }),
    error => {
      const diagnostics = error.nativeTargetDiagnostics;
      assert.ok(diagnostics, "the driver error must not escape without diagnostics");
      assert.equal(diagnostics.stage, "read", "the failure must say it was the read, not the settle loop");
      assert.equal(diagnostics.observations, 0, "no observation completed");
      assert.ok(Array.isArray(diagnostics.recent));
      assert.equal(diagnostics.timeoutMs, 45000);
      return true;
    });
});

test("the original driver message is preserved, not replaced", async () => {
  const original = "SafariDriver POST /execute/sync: The operation was aborted due to timeout";
  await assert.rejects(
    () => waitForStableNativeTarget(async () => { throw new Error(original); },
      { now: () => 0, pause: async () => {} }),
    error => {
      assert.match(error.message, /execute\/sync/, "the transport detail must survive");
      return true;
    });
});

test("a settle failure is still distinguished from a read failure", async () => {
  // A clock the loop can read many times per iteration but that only advances
  // when time is actually spent - otherwise `now()` moves past the deadline
  // between the loop's own bookkeeping calls and the body never runs.
  let clock = 0;
  const now = () => clock;
  const advance = ms => { clock += ms; };
  await assert.rejects(
    () => waitForStableNativeTarget(async () => { advance(20000); return { ready: false }; },
      { now, pause: async () => {} }),
    error => {
      assert.equal(error.nativeTargetDiagnostics.stage, "settle",
        "a loop that ran out of budget is not a transport failure");
      assert.ok(error.nativeTargetDiagnostics.observations > 0,
        "the loop must have observed at least once before giving up");
      return true;
    });
});

test("the audit prints the samples instead of only storing them", () => {
  assert.match(AUDIT, /Native target readiness/,
    "the failure path must open a group naming what was observed");
  assert.match(AUDIT, /the first read did not return/,
    "an empty sample list must be distinguishable from a settle failure");
  const stored = AUDIT.indexOf("report.failedNativeTargetReadiness =");
  const printed = AUDIT.indexOf("Native target readiness");
  assert.ok(stored > 0 && printed > 0 && printed > stored,
    "the print must happen after the samples are recorded");
  assert.match(SOURCE, /stage: "read"/, "the read stage must be labelled in the source");
});
