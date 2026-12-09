// The settle loop must be bounded by the budget it advertises, and it must
// never lose the observations that explain a failure.
//
// Measured on CI run 47924552060 (`Native iOS Safari`, 16 steps): a hosted cold
// Simulator raised
//   SafariDriver POST /session/.../execute/sync: The operation was aborted due to timeout
// from inside `waitForStableNativeTarget`. One execute is allowed 60 s and the
// whole settle loop is bounded to 45 s, so the loop's `while (now() < deadline)`
// guard could not prevent the read it was guarding: the abort was thrown inside
// the await, escaped the loop, and discarded every observation collected so far.
// These cases reproduce that shape against the real helper with no driver.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { waitForStableNativeTarget } from "../scripts/lib/native-safari.mjs";

const TIMEOUT_SYMBOL = "The operation was aborted due to timeout";

/** A read that never answers until told to, modelling a stalled WebDriver call. */
function stallingRead() {
  const pending = [];
  let calls = 0;
  const read = () => {
    calls++;
    return new Promise((_, reject) => pending.push(reject));
  };
  return { read, pending, calls: () => calls };
}

test("a read that outlives the settle budget is bounded by it, not left to abort", async () => {
  const { read } = stallingRead();
  const started = Date.now();
  await assert.rejects(
    waitForStableNativeTarget(read, { timeout: 150 }),
    (error) => {
      // The message now carries a bounded summary of the same diagnostics. It
      // used to be this exact string and nothing else, which is what CI
      // 48003401775 showed the annotation — a bare "did not settle" with the
      // collected object unreachable. The prefix stays; the suffix is evidence.
      assert.match(error.message, /^Native target did not settle or remained occluded \(observations=\d+ expiredReads=\d+ elapsedMs=\d+\/\d+\)$/);
      const d = error.nativeTargetDiagnostics;
      assert.equal(d.observations, 0, "an expired read is not counted as a sample");
      assert.equal(d.expiredReads, 1, "the expired read is recorded");
      assert.equal(d.recent.at(-1).expired, true);
      return true;
    });
  const elapsedMs = Date.now() - started;
  assert.ok(elapsedMs < 2000, `settle gave up in ${elapsedMs} ms, well inside its own budget`);
});

test("a stalled read no longer escapes as a driver timeout with no diagnostics", async () => {
  const { read, pending } = stallingRead();
  const error = await waitForStableNativeTarget(read, { timeout: 120 }).then(() => null, (e) => e);
  assert.ok(error, "the helper still fails closed");
  assert.doesNotMatch(error.message, new RegExp(TIMEOUT_SYMBOL));
  assert.equal(typeof error.nativeTargetDiagnostics, "object");
  assert.equal(error.nativeTargetDiagnostics.timeoutMs, 120);
  for (const reject of pending) reject(new Error(TIMEOUT_SYMBOL));
  await new Promise((resolve) => setTimeout(resolve, 50));
});

test("a read that rejects on its own still fails closed, and keeps its evidence", async () => {
  const read = () => Promise.reject(new Error(`${TIMEOUT_SYMBOL} (real driver abort)`));
  const error = await waitForStableNativeTarget(read, { timeout: 5000 }).then(() => null, (e) => e);
  assert.ok(error, "a failing read is never swallowed");
  assert.match(error.message, new RegExp(TIMEOUT_SYMBOL));
  assert.equal(error.nativeTargetDiagnostics.lastReadError, `${TIMEOUT_SYMBOL} (real driver abort)`);
});

test("a target that settles is still accepted, and readiness is not relaxed", async () => {
  let calls = 0;
  const settle = () => ({
    ready: true, width: 390, height: 844,
    conditions: { documentComplete: true, fontsLoaded: true, elementPresent: true, visibleRect: true, hitContained: true },
  });
  const accepted = await waitForStableNativeTarget(() => { calls++; return Promise.resolve(settle()); }, { timeout: 5000 });
  assert.equal(accepted.ready, true);
  assert.ok(calls >= 3, `needed ${calls} reads; stability still requires repeated identical samples`);

  let notReadyCalls = 0;
  const error = await waitForStableNativeTarget(
    () => { notReadyCalls++; return Promise.resolve({ ready: false, conditions: { fontsLoaded: false } }); },
    { timeout: 300, pause: () => new Promise((r) => setTimeout(r, 20)) }).then(() => null, (e) => e);
  assert.ok(error, "a target that never reports ready is still a failure");
  assert.ok(notReadyCalls > 1, "the loop really did retry");
});

test("the budget timer is ref'd, so a stalled read cannot let the process exit early", () => {
  // Measured while fixing this: with `{ ref: false }` on the race timer, a
  // process whose only pending work is the budget exited with "unsettled
  // top-level await" (exit 13) and recorded no failure at all. The timer is the
  // only thing bounding a read that never answers, so it must keep the process
  // alive. Asserted on the source because the failure mode is process exit, not
  // an exception any in-process assertion can observe.
  const source = readFileSync(new URL("../scripts/lib/native-safari.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /ref:\s*false/, "the settle budget timer must not be unref'd");
});

test("a successful settle leaves no timer behind, so the process can exit", async () => {
  // The ref'd budget timer must be cleared when the race settles. Measured
  // while fixing this: a bare `delay()` timer survives its own race, so every
  // successful read kept the process alive for up to the remaining budget —
  // in the iOS audit that is up to 45 s of dead time per settled target, on a
  // job whose whole reason for existing is a watchdog budget.
  const source = readFileSync(new URL("../scripts/lib/native-safari.mjs", import.meta.url), "utf8");
  assert.match(source, /clearTimeout\(expiredTimer\)/, "the settle budget timer must be cleared once the race settles");

  // Behavioural check: run the settle in a child process. A leaked ref'd timer
  // keeps that child alive past its own work; a cleared one lets it exit now.
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { waitForStableNativeTarget } from ${JSON.stringify(new URL("../scripts/lib/native-safari.mjs", import.meta.url).href)};
    await waitForStableNativeTarget(() => Promise.resolve({ ready: true, conditions: {} }), { timeout: 45000 });
    console.log("settled");
  `], { encoding: "utf8", timeout: 10000 });
  assert.equal(child.status, 0, `child exited ${child.status}: ${child.stderr}`);
  assert.match(child.stdout, /settled/);
  // If a 45 s timer had survived, this call would have been killed at 10 s.
});

test("a stalled read gets exactly one attempt, and the elapsed time may pass the budget once", async () => {
  // Two properties that are easy to mis-state when arguing about the budget:
  //
  // 1. A read that never answers is clamped to the remaining budget, recorded as
  //    expired, and the loop breaks. It is NOT retried within the loop, so
  //    `expiredReads: 1` always means one stalled read ended the wait — the
  //    budget buys one clamped attempt, not three.
  // 2. The loop checks the deadline *before* starting a read, so a read that
  //    begins just under the deadline runs past it. `elapsedMs` therefore can
  //    exceed `timeoutMs`, and any assertion that ties them must allow one read's
  //    duration.
  const stall = { started: 0, read: () => { stall.started += 1; return new Promise(() => {}); } };
  const error = await waitForStableNativeTarget(stall.read, { timeout: 150, pause: () => {} })
    .then(() => null, (e) => e);
  assert.equal(stall.started, 1, "one attempt, not a retry loop");
  assert.equal(error.nativeTargetDiagnostics.expiredReads, 1);
  assert.equal(error.nativeTargetDiagnostics.observations, 0,
    "an expired read is never counted as a sample");

  let clock = 0, started = 0;
  const slow = () => { started += 1; clock += 60; return Promise.resolve({ ready: false }); };
  const overrun = await waitForStableNativeTarget(slow, {
    timeout: 600, now: () => clock, pause: () => { clock += 50; },
  }).then(() => null, (e) => e);
  const d = overrun.nativeTargetDiagnostics;
  assert.ok(d.elapsedMs > d.timeoutMs,
    `a read that starts before the deadline finishes after it: ${d.elapsedMs} > ${d.timeoutMs}`);
  assert.ok(d.elapsedMs <= d.timeoutMs + 110,
    `the overrun is bounded by one read plus one pause, got ${d.elapsedMs - d.timeoutMs} ms`);
  assert.equal(d.expiredReads, 0, "no read stalled: every one answered");
});
