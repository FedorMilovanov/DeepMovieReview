// A receipt is evidence. Mutation tests prove a guard FAILS when its behaviour is
// removed; they do not prove the receipt REPORTS what happened. This file compares
// the diagnostics against a count the harness keeps independently.
//
// It found a real off-by-one: the read whose rejection ends the loop was never
// counted, because `observations++` ran after the try/catch that rethrows. A
// receipt reading `observations: 6` on 48205202712 meant seven reads.
import assert from "node:assert/strict";
import test from "node:test";
import { waitForStableNativeTarget } from "../scripts/lib/native-safari.mjs";

/** Run the loop and report both what the harness saw and what the receipt claims. */
function compare(read, { timeout = 2000 } = {}) {
  const truth = { reads: 0, clock: 0 };
  const counting = () => {
    truth.reads += 1;
    truth.clock += 250;
    return read(truth.reads);
  };
  return waitForStableNativeTarget(counting, {
    timeout, now: () => truth.clock, pause: () => { truth.clock += 50; },
  }).then(
    () => ({ settled: true, reads: truth.reads }),
    (error) => ({ settled: false, reads: truth.reads, diagnostics: error.nativeTargetDiagnostics }),
  );
}

test("a run that settles reports no count at all — and that is the only silent case", () => {
  return compare(() => ({ ready: true, conditions: { documentComplete: true } })).then((result) => {
    assert.equal(result.settled, true);
    assert.equal(result.reads, 3, "three identical samples satisfy the contract");
  });
});

test("a run that never becomes ready counts every read it made", () => {
  return compare(() => ({ ready: false, conditions: { documentComplete: false } })).then((result) => {
    assert.equal(result.settled, false);
    assert.equal(result.diagnostics.observations, result.reads,
      `receipt says ${result.diagnostics.observations}, harness counted ${result.reads}`);
  });
});

test("the read that rejects is counted as an attempt", () => {
  // The defect this file exists for: the failing read used to be invisible.
  return compare((n) => {
    if (n === 3) throw new Error("aborted");
    return { ready: false };
  }).then((result) => {
    assert.equal(result.reads, 3);
    assert.equal(result.diagnostics.observations, 3,
      "an attempt that throws is still an attempt");
    assert.equal(result.diagnostics.lastReadError, "aborted");
    assert.equal(result.diagnostics.observations - 1, 2,
      "two reads had completed before it: the receipt must not conflate the two");
  });
});

test("a first read that rejects reports one observation, not zero", () => {
  return compare(() => { throw new Error("first read rejects"); }).then((result) => {
    assert.equal(result.reads, 1);
    assert.equal(result.diagnostics.observations, 1);
    assert.equal(result.diagnostics.lastReadError, "first read rejects");
  });
});

test("observations never exceeds the reads actually made", () => {
  // The invariant that matters for every claim about the loop: the receipt cannot
  // claim more attempts than happened, and (now) cannot claim fewer.
  const scenarios = [
    () => ({ ready: false }),
    (n) => { if (n === 2) throw new Error("x"); return { ready: false }; },
    (n) => { if (n === 5) throw new Error("y"); return { ready: n > 2 }; },
  ];
  return Promise.all(scenarios.map((s) => compare(s))).then((results) => {
    for (const result of results) {
      if (result.settled) continue;
      assert.ok(result.diagnostics.observations <= result.reads,
        `${result.diagnostics.observations} observations from ${result.reads} reads`);
      assert.ok(result.diagnostics.observations >= result.reads - 0,
        `receipt undercounts: ${result.diagnostics.observations} of ${result.reads}`);
    }
  });
});
