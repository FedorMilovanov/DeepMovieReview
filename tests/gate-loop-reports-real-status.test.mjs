// A gate loop must report the status it actually saw.
//
// Measured on run 48464387541, job app-shell, step 19:
//
//   canonical-reader-audit failed (exit 0)
//
// Red gate, message saying it exited 0. Inside an `if !` branch, $? is the
// status of the `!` inversion - 0 whenever the branch is entered - not the
// status of the command. So every failure in that four-gate loop reported
// "(exit 0)", and the log could not say whether node crashed or returned 1.
//
// The subtle part, verified in a shell: the obvious repair also fails.
//
//   if ! run; then status=$?; ...   # still 0, same inversion
//   status=0; run || status=$?      # correct
//
// This guard pins both the absence of the lying form and the presence of a
// capture that happens before the branch, so the fix cannot be undone by
// someone who "tidies" it back into the obvious-but-wrong shape.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const CI = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

function gateLoop() {
  const start = CI.indexOf("for gate in investigation-audit");
  assert.ok(start > 0, "the multi-gate loop must still exist");
  const end = CI.indexOf("\n          done", start);
  assert.ok(end > start, "the loop must be closed");
  return CI.slice(start, end);
}

test("the gate loop does not print $? from inside the failure branch", () => {
  const loop = gateLoop();
  // The exact lie: $? evaluated inside the `then` of `if !`.
  assert.doesNotMatch(loop, /exit \$status\)"[\s\S]*\$status=\$\?/,
    "status must be captured before the branch, not inside it");
  assert.doesNotMatch(loop, /::error[^\n]*\$status\)"[^\n]*$[\s\S]*if ! /m,
    "a message built after an `if !` cannot trust $?");
});

test("the status is captured before the branch that reports it", () => {
  const loop = gateLoop();
  // The correct shape, and the one ordered property that makes it correct.
  const capture = loop.search(/status=0\s*\n\s*node\b[^\n]*\|\|\s*status=\$\?/);
  assert.ok(capture >= 0,
    "the loop must run `status=0; node ... || status=$?` before deciding, or the " +
    "reported code is the inversion's, not the gate's");
  const branch = loop.search(/if\s*\[\s*"\$status"\s*-ne\s*0\s*\]/);
  assert.ok(branch > capture, "the branch must read the captured status");
  assert.match(loop, /failed \(exit \$status\)/,
    "the message must print the captured status");
});

test("the loop still exits 1 on a failed gate", () => {
  // The fix must not turn a failure into a pass.
  const loop = gateLoop();
  assert.match(loop, /exit 1/, "a failed gate must still fail the step");
});

test("all four gates are still guarded", () => {
  const loop = gateLoop();
  for (const gate of ["investigation-audit", "investigation-acts-audit",
    "canonical-reader-audit", "reader-gate-mutation-audit"]) {
    assert.ok(loop.includes(gate), `${gate} must remain in the loop`);
  }
});
