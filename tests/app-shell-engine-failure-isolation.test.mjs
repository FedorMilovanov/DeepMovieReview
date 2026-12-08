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

test("all three engines remain in the fan-out", () => {
  const step = browserAuditStep();
  assert.match(step, /for engine in chromium firefox webkit; do/,
    "dropping an engine would hide failures rather than isolate them");
});
