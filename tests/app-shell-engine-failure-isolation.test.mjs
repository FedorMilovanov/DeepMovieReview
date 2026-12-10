// One reader engine failing must not cancel the rest of the audit.
//
// Measured on CI 48123150060: `chromium no-js duel reaches the exact subtitle
// record` timed out on `page.waitForURL`, hit `exit $status` inside the engine
// loop, and so firefox, webkit, reading-quality for all three engines, PDF
// inspection and the browser audit never ran. The job reported one engine's
// failure and lost the other two engines of coverage — and app-shell is a
// required check, so a flaky single test became a red required gate with four
// audits unmeasured.
//
// Failing fast is the correct default for a build step; it is the wrong default
// for a coverage fan-out, where the remaining work is independent.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const WORKFLOW = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

function browserAuditStep() {
  const start = WORKFLOW.indexOf("Browser visual and reader audit");
  assert.ok(start > 0, "the audit step must still exist");
  // It ends at the next step declaration at the same indentation.
  const rest = WORKFLOW.slice(start);
  const end = rest.indexOf("\n      - name: Preserve interrupted reader diagnostics");
  assert.ok(end > 0, "the following step must still exist");
  return rest.slice(0, end);
}

test("the engine loop collects failures instead of exiting on the first", () => {
  const step = browserAuditStep();
  assert.match(step, /engine_failures=\(\)/, "failures must be collected");
  assert.match(step, /engine_failures\+=/, "each failing engine must be recorded");
  // The original bug: a bare `exit "$status"` inside the loop aborts the fan-out.
  // Slice from the `for` to its matching `done` on its own line — a bare
  // indexOf("done") finds the "done" inside "did not".
  const loopStart = step.indexOf("for engine in chromium firefox webkit");
  const loopEnd = step.indexOf("\n          done", loopStart);
  assert.ok(loopEnd > loopStart, "the loop must be closed by a done on its own line");
  const loop = step.slice(loopStart, loopEnd);
  // The one remaining `exit` is legitimate: if `tee` could not record the engine
  // output there is nothing to diagnose with, so that path still stops. What must
  // not abort the fan-out is an ENGINE failure.
  assert.doesNotMatch(loop, /exit "\$status"/,
    "an engine failure must be collected, not exit the loop");
  assert.match(loop, /engine_failures\+=/, "the collected failure is what the step reports later");
});

test("the step still fails, but only after the rest of the audit has run", () => {
  const step = browserAuditStep();
  const deferred = step.lastIndexOf("engine_failures[@]");
  assert.ok(deferred > 0, "there must be a deferred check");
  const browserAudit = step.lastIndexOf("scripts/browser-audit.mjs");
  assert.ok(deferred > browserAudit,
    "the failure check must come after the browser audit, not before it");
  assert.match(step.slice(deferred), /exit 1/, "a collected failure must still fail the step");
});

test("the mobile and reading timeouts are collected too, not fatal", () => {
  // Measured on PR #181 (`a9fa72fe`): webkit reading-quality hit its `timeout 6m`
  // bound mid-PASS under the honest dynamic homepage — exit 124 under `set -e`
  // killed the whole step and cancelled the browser audit that follows the loop,
  // exactly the loss the fan-out above exists to prevent. Every timeout-guarded
  // command in the loop must report into engine_failures, not exit.
  const step = browserAuditStep();
  const loopStart = step.indexOf("for engine in chromium firefox webkit");
  const loopEnd = step.indexOf("\n          done", loopStart);
  const loop = step.slice(loopStart, loopEnd);
  for (const guard of ["mobile $engine", "reading $engine"]) {
    assert.ok(loop.includes(`engine_failures+=("${guard}`),
      `${guard} must collect its failure`);
  }
  // The reading bound is a hang detector and must sit above the honest tail of
  // the slowest engine on the heaviest surface (the current measured tail is
  // ~6-8 min on webkit after `/` became request-time).
  assert.match(loop, /timeout 10m env BASE_URL=http:\/\/127\.0\.0\.1:3212 READING_BROWSER/,
    "the reading bound must leave headroom above the measured healthy tail");
});

test("all three engines remain in the fan-out", () => {
  const step = browserAuditStep();
  assert.match(step, /for engine in chromium firefox webkit; do/,
    "dropping an engine would hide failures rather than isolate them");
});

test("every pipe inside the fan-out is bounded, including the tees", () => {
  // Measured on run 48468261909: the step reported
  //   reading chromium (exit 1)
  //   Failed command (exit 1): tee "/tmp/dmr-reading-$engine.log"
  // A bare `tee` runs under `set -e`, so a disk or permission problem ends the
  // step BEFORE engine_failures is reported - one unwritable log file costs the
  // rest of the audit, which is exactly the loss the fan-out exists to prevent.
  const step = browserAuditStep();
  const lines = step.split("\n");
  const offenders = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (!/\|\s*tee\b/.test(lines[index])) continue;
    // A guarded pipe captures PIPESTATUS, which requires `set +e` immediately
    // before it and a `statuses=` read immediately after.
    const boundedBefore = /set \+e/.test(lines[index - 1] ?? "");
    const capturedAfter = /statuses=\(/.test(lines[index + 1] ?? "");
    const statusChecks = lines.slice(index + 2, index + 5).join("\\n");
    const producerRecorded = /statuses\\[0\\]/.test(statusChecks);
    const teeRecorded = /statuses\\[1\\]/.test(statusChecks);
    if (!(boundedBefore && capturedAfter && producerRecorded && teeRecorded)) {
      offenders.push(lines[index].trim().slice(0, 90));
    }
  }
  assert.deepEqual(offenders, [],
    "a pipe under set -e aborts the fan-out instead of collecting a failure");
});
