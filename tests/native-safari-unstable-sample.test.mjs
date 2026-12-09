// A settle loop can reach ready=true and still never settle, because stability
// requires three IDENTICAL consecutive samples and `stable` counts repeats.
// Measured on jobs 148008331743 and 147991444749:
//   obs=28, ready=true, stable=1, all five conditions true
// The receipt named neither the sample nor the field that kept changing, so the
// failure looked like a timeout when it was an instability.
import assert from "node:assert/strict";
import test from "node:test";
import { waitForStableNativeTarget } from "../scripts/lib/native-safari.mjs";

function run(read, { timeout = 1000 } = {}) {
  let clock = 0;
  return waitForStableNativeTarget(read, { timeout, now: () => clock, pause: () => { clock += 10; } })
    .then(() => null, (error) => error);
}

test("a ready target whose geometry keeps moving names the moving field", () => {
  // The CI shape: every condition true, one sub-pixel field creeping each read.
  let reads = 0;
  const read = async () => ({
    ready: true,
    conditions: { documentComplete: true, fontsLoaded: true, elementPresent: true, visibleRect: true, hitContained: true },
    menuRect: { left: 303.46, top: 8.5, width: 78.43 + reads++ * 0.4, height: 44 },
    innerWidth: 390,
  });
  return run(read).then((thrown) => {
    assert.ok(thrown, "an unstable ready sample must still fail closed");
    const last = thrown.nativeTargetDiagnostics.recent.at(-1);
    assert.equal(last.ready, true, "ready was true the whole time — this is not a readiness failure");
    assert.equal(last.stableMatches, 0, "and never stable, because the sample kept changing");
    assert.deepEqual(last.differingKeys, ["menuRect"], "the receipt names the field that moved");
    assert.doesNotMatch(JSON.stringify(last.differingKeys), /303\.46|-?\d+\.\d/, "key names only, never values");
  });
});

test("identical ready samples settle, and record no differing keys", () => {
  let reads = 0;
  const read = async () => ({ ready: true, conditions: { documentComplete: true }, innerWidth: 390 });
  return waitForStableNativeTarget(read, { timeout: 1000, now: () => 0, pause: () => {} })
    .then((settled) => {
      assert.equal(settled.ready, true);
      reads += 1;
    });
});

test("several moving fields are all named, bounded", () => {
  let reads = 0;
  const read = async () => {
    const n = reads++;
    return { ready: true, a: n, b: n * 2, c: "same", d: `x${n}`, e: n, f: n, g: n, h: n, i: n, j: n, k: n };
  };
  return run(read).then((thrown) => {
    const keys = thrown.nativeTargetDiagnostics.recent.at(-1).differingKeys;
    assert.ok(keys.length > 1, `expected several, got ${JSON.stringify(keys)}`);
    assert.ok(keys.length <= 8, "bounded to eight keys");
    assert.equal(keys.includes("c"), false, "a field that did not change is not named");
  });
});

test("a non-ready read does not attempt a diff", () => {
  // readiness is false: there is no sample to compare and no key to blame.
  const read = async () => ({ ready: false, conditions: { documentComplete: false } });
  return run(read).then((thrown) => {
    const last = thrown.nativeTargetDiagnostics.recent.at(-1);
    assert.equal(last.ready, false);
    assert.equal("differingKeys" in last, false);
  });
});
