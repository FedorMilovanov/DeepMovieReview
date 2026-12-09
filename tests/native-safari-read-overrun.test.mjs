// A read that rejects must say how long it ran against the allowance it was
// given. Measured on 48205202712 (job 147968685879): the settle receipt reported
//   observations: 6, expiredReads: 0, elapsedMs: 134028
// with the previous retained sample having completed at 23529 ms — so one read
// spanned 110499 ms against a declared 60 s allowance and the loop's own per-read
// bound recorded that it never fired. Two different defects produce that shape,
// and only the elapsed-vs-allowance pair tells them apart.
import assert from "node:assert/strict";
import test from "node:test";
import { waitForStableNativeTarget, safariRequestTimeout } from "../scripts/lib/native-safari.mjs";

const allowance = safariRequestTimeout("/execute/sync");

function rejectedAfter(readMs, budget = 180000) {
  let clock = 0;
  const read = () => {
    clock += readMs;
    return Promise.reject(new Error("SafariDriver POST /execute/sync: The operation was aborted due to timeout"));
  };
  return waitForStableNativeTarget(read, { timeout: budget, now: () => clock, pause: () => {} })
    .then(() => null, (error) => error);
}

test("a read that outlived its allowance reports the overrun, not just an abort", () => {
  assert.equal(allowance, 60000, "the declared allowance this came from");
  return rejectedAfter(110499).then((thrown) => {
    assert.ok(thrown?.nativeTargetDiagnostics, "the failure still carries diagnostics");
    const d = thrown.nativeTargetDiagnostics;
    assert.equal(d.lastReadElapsedMs, 110499);
    assert.equal(d.perReadTimeoutMs, 60000);
    assert.equal(d.lastReadOverranAllowanceMs, 50499,
      "a 110499 ms read against a 60000 ms allowance overran by 50499 ms");
    assert.equal(d.expiredReads, 0, "and the loop's own bound never recorded an expiry");
    assert.equal(d.lastReadError, "SafariDriver POST /execute/sync: The operation was aborted due to timeout",
      "the driver's own words survive unchanged");
  });
});

test("a read that stayed inside its allowance reports no overrun", () => {
  // 1.8 s is a normal read; there is nothing to explain and nothing to print.
  return rejectedAfter(1800).then((thrown) => {
    const d = thrown.nativeTargetDiagnostics;
    assert.equal(d.lastReadOverranAllowanceMs, 0);
    assert.equal(d.lastReadElapsedMs, 1800);
  });
});

test("an expired read is still counted as expired, not as an overrun", () => {
  // The budget path and the rejection path must not be confused: a read cut short
  // by the remaining budget is a known shortfall, not evidence of a stuck client.
  //
  // The per-read budget is a REAL timer (deliberately — an unref'd one records
  // nothing), so the injected clock cannot make it expire. Use a small real
  // budget: the read never answers and the loop's own bound ends it.
  const read = () => new Promise(() => {});
  return waitForStableNativeTarget(read, { timeout: 300, pause: () => {} })
    .then(() => null, (error) => error)
    .then((thrown) => {
      assert.ok(thrown, "running out of budget still throws");
      const d = thrown.nativeTargetDiagnostics;
      assert.equal(d.expiredReads, 1, "the expired sample is recorded as expired");
      assert.equal(d.observations, 0, "an expired read is never counted as a sample");
      assert.equal(d.lastReadOverranAllowanceMs, undefined,
        "no read rejected, so there is no rejection overrun to report");
    });
});
