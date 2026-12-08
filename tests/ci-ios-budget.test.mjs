import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The native iOS job is the one gate in CI that can only run on a macOS runner,
// so its budget cannot be discovered by running it — it has to be derived from
// the timeouts the audit declares. It was 50 minutes while the script's own
// bounded worst case was over 70: a run that took its designed retry path would
// be killed, and a killed job reports "ran out of minutes" instead of the touch
// cancellation that caused the retry. This test keeps the number honest.

// Every bound below is written in milliseconds by the scripts; the job cap is
// minutes. Converting in one place keeps the comparison honest.
const msToSeconds = (value) => Number(value) / 1000;

/** Longest budget the audit can spend before publishing evidence. */
function worstCaseSeconds() {
  const audit = readFileSync("scripts/ios-safari-audit.mjs", "utf8");
  const retry = readFileSync("scripts/lib/ios-fresh-simulator.mjs", "utf8");
  const xctest = readFileSync("scripts/lib/ios-xctest-gesture.mjs", "utf8");

  // Cold boot of the primary device: `simctl bootstatus` bound.
  const primaryBoot = msToSeconds(/report\.bootTiming = \{ timeoutMs: (\d+) \}/.exec(audit)[1]);
  // Cold boot of the isolated retry device: same bound, in the retry helper.
  const retryBoot = msToSeconds(/simctl", "bootstatus"[\s\S]{0,200}?timeout: (\d+)/.exec(retry)[1]);
  assert.equal(primaryBoot, retryBoot, "both cold boots use one declared bound; update this test with them");

  // The XCUITest deadline plus the SIGKILL grace the runner grants it.
  // Declared in whole minutes now, so the bound reads as a duration instead of a
  // number you have to divide in your head — and so it cannot silently fail to
  // parse when the form changes.
  const minutes = /const timeoutMs = (\d+) \* 60 \* 1000;/.exec(xctest);
  assert.ok(minutes, "the XCUITest ceiling must be declared in whole minutes");
  const xcodebuild = Number(minutes[1]) * 60;
  const killGrace = msToSeconds(/deadlineMs \+ (\d+)/.exec(xctest)[1]);

  // Everything else the script bounds: driver startup, four native routes,
  // scene support, evidence capture, screenshot transport.
  // Only plausible command bounds: `timeout: 1` in a retry loop is not a second.
  const other = [...audit.matchAll(/timeout: (\d+)\b/g)]
    .map((match) => msToSeconds(match[1]))
    .filter((value) => value >= 1000 && value <= 600000)
    .reduce((sum, value) => sum + value, 0);

  const perAttempt = primaryBoot + xcodebuild + killGrace + other;
  return { perAttempt, total: perAttempt * 2 };
}

test("native iOS job: the cap covers its own retry path", () => {
  const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
  const job = /native-ios:[\s\S]*?\n  rendered-contrast:/.exec(workflow)?.[0];
  assert.ok(job, "the native-ios job is still in ci.yml");
  const capMinutes = Number(/timeout-minutes: (\d+)/.exec(job)[1]);

  const { perAttempt, total } = worstCaseSeconds();
  // Job-level work the audit does not bound: checkout, npm ci, build, enabling
  // safaridriver, publication of two evidence trees, bounded history recovery.
  // Measured locally at 21 s build + 10 s install; 900 s is generous headroom
  // for a cold macOS runner and keeps the assertion a lower bound, not a guess.
  const overhead = 900;
  const neededMinutes = Math.ceil((total + overhead) / 60);

  assert.ok(
    capMinutes >= neededMinutes,
    `native-ios cap is ${capMinutes} min but its declared worst case is ${neededMinutes} min ` +
      `(${perAttempt} s per attempt x 2 attempts + ${overhead} s overhead)`,
  );
  // And it must stay bounded: no job may be given a day because a timeout grew.
  assert.ok(capMinutes <= 120, "the cap must stay bounded, not become unbounded headroom");
});

test("native iOS job: a timeout is never treated as the retry trigger", () => {
  // The isolated retry exists for a correlated Simulator digitizer
  // cancellation, and only for it. If a timed-out xcodebuild could trigger the
  // retry, raising the cap would be hiding one long attempt behind a second
  // one instead of covering a real failure — and the retry would double the
  // very cost the cap has to cover.
  const retry = readFileSync("scripts/lib/ios-cancellation-retry.mjs", "utf8");
  // `build?.code !== 65` and `build.timedOut !== false` are the guard: a
  // timeout is reported by our own timer, which also sets `timedOut`.
  assert.match(retry, /build\.timedOut !== false/, "a timed-out xcodebuild must not be retryable");
  assert.match(retry, /build\?\.code !== 65/, "only a genuine test failure (code 65) is retryable");
});

test("native iOS gesture: readiness is asserted before every baseline fetch", () => {
  // SEXTANT (#172) showed the ordering defect this pins: a controlled loopback
  // server that started 800 ms late failed immediately on the FULL/NONE article
  // baseline, because the barrier sat *after* them — no probe was ever made. The
  // root probe reached that same server later, which is what made the mistake
  // invisible to a test that only called the barrier directly.
  const source = readFileSync("scripts/lib/ios-xctest-gesture.mjs", "utf8");
  const body = source.slice(source.indexOf("export async function runNativeGestureXCTest"));
  const barrier = body.indexOf("await waitForNativeServer(");
  assert.ok(barrier > 0, "the gesture run must assert readiness at all");

  const fetchers = [
    ["articleSectionBaseline(", "the FULL/NONE article baselines"],
    ["routeMarkerBaseline(", "the route-marker baselines"],
    ["startNativeObservationProxy(", "the observing proxy"],
  ];
  for (const [call, what] of fetchers) {
    const at = body.indexOf(call);
    assert.ok(at > 0, `${what} must still exist`);
    assert.ok(
      barrier < at,
      `${what} must be fetched after readiness is asserted; the barrier is at ${barrier}, the call at ${at}`,
    );
  }
  // A readiness wait that only runs when something else already succeeded proves
  // nothing, so it also has to be inside the same try block, before the phase
  // that renames the fetch.
  assert.ok(!/report\.phase = "fetching independent FULL and NONE HTML baselines";[\s\S]{0,200}?waitForNativeServer/.test(body),
    "the barrier must not sit between the phase marker and the fetch it announces");
});

test("native iOS job: the readiness wait is inside the declared budget", () => {
  // The barrier is bounded (40 probes x 250 ms + per-probe timeout), but the
  // budget test above derives its total from the audit's own `timeout:` numbers
  // and would miss a wait expressed in attempts. Pin both numbers so a later
  // change cannot quietly make the worst case longer than the cap.
  const source = readFileSync("scripts/lib/ios-xctest-gesture.mjs", "utf8");
  const fn = source.slice(source.indexOf("export async function waitForNativeServer"));
  const body = fn.slice(0, fn.indexOf("\n}\n"));
  const attempts = Number(/attempts = (\d+)/.exec(body)[1]);
  const pauseMs = Number(/delay\((\d+)\)/.exec(body)[1]);
  const timeoutMs = Number(/timeoutMs = (\d+)/.exec(body)[1]);
  const worstSeconds = (attempts * (pauseMs + timeoutMs)) / 1000;
  // Two attempts exist (primary + isolated retry), and the job has to absorb both.
  assert.ok(worstSeconds * 2 <= 300,
    `two readiness waits must stay under five minutes of the job cap, got ${worstSeconds * 2} s`);
});
