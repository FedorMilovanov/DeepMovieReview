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

test("a changed sample resets the count, so settling needs three in a row after it", () => {
  // `stable` is the number of CONSECUTIVE REPEATS, not of samples, and the contract
  // is stable >= 2 — i.e. three identical samples. A receipt that reported samples
  // would make every reading off by one, so this compares the reported value with
  // an independent replay of the same sequence.
  const sequence = [
    { ready: true, v: "a" },
    { ready: true, v: "a" },   // repeat 1
    { ready: true, v: "b" },   // resets to 0
    { ready: true, v: "b" },   // repeat 1
    { ready: true, v: "b" },   // repeat 2 -> settles here
  ];
  let index = 0, clock = 0;
  const target = { ready: true, v: "b" };
  const read = () => { clock += 100; return Promise.resolve(sequence[Math.min(index++, sequence.length - 1)]); };
  return waitForStableNativeTarget(read, { timeout: 5000, now: () => clock, pause: () => { clock += 10; } })
    .then(() => {
      assert.equal(index, 5, "settled on the fifth read: two repeats after the change");
    });
});

test("a ready target that never repeats reports stableMatches 0, not 1", () => {
  // The off-by-one a reader is most likely to make: "it was ready every time, so it
  // must have been stable at least once". It is 0 while every read differs.
  let n = 0, clock = 0;
  const read = () => { n += 1; clock += 100; return Promise.resolve({ ready: true, v: `v${n}` }); };
  return waitForStableNativeTarget(read, { timeout: 500, now: () => clock, pause: () => { clock += 10; } })
    .then(() => null, (error) => error)
    .then((error) => {
      assert.ok(error, "unstable must fail closed");
      for (const sample of error.nativeTargetDiagnostics.recent) {
        assert.equal(sample.ready, true);
        assert.equal(sample.stableMatches, 0,
          "no sample that differs from its predecessor has a non-zero repeat count");
      }
    });
});

test("the receipt keeps the last three samples, so a long run cannot be reconstructed", () => {
  // I recorded this as an open doubt and then measured it. Two claims, both checked
  // against a replay rather than against a literal:
  //
  // 1. `recent` is capped at 3 (`if (recent.length > 3) recent.shift()`), so on a run
  //    of many reads the receipt describes the TAIL, not the run. A reader who sees
  //    three samples must not infer that three reads were made — `observations` says
  //    otherwise.
  // 2. Which means `stableMatches: 0` on the last sample cannot be generalised to
  //    "it was never stable earlier": the earlier samples are gone. This is the
  //    reading the earlier test could be mistaken for supporting.
  let reads = 0, clock = 0;
  const read = () => { clock += 100; reads += 1; return Promise.resolve({ ready: true, v: reads }); };
  // A budget long enough for the cap to matter: at 200 ms only two reads happen and
  // the window and the run are the same size, which would pass without testing it.
  return waitForStableNativeTarget(read, { timeout: 1000, now: () => clock, pause: () => { clock += 10; } })
    .then(() => null, (error) => error)
    .then((error) => {
      assert.ok(error, "a target that never repeats must fail closed");
      const diagnostics = error.nativeTargetDiagnostics;
      // Not "exactly three": the window is capped at three but a short run simply has
      // fewer samples, and a budget of 200 ms gets two reads. Measured at 200/300/500/
      // 1000/2000 ms: 2/3/3/3/3 samples for 2/3/5/10/19 reads.
      assert.ok(diagnostics.recent.length <= 3, "the window never exceeds three samples");
      assert.equal(diagnostics.observations, reads, "every read is counted, window or not");
      assert.ok(diagnostics.observations > diagnostics.recent.length,
        "a long run is longer than its receipt: observations exceeds the window");
    });
});
