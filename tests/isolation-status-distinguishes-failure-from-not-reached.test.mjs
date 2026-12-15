import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Measured on run 48849788983 (head 6b31ba6): the isolated gesture run failed
// inside withFreshGestureSimulator, which threw. The line that assigns
// `report.nativeGestureIsolation.status` sat after the await, so it never ran,
// and the field kept only { method, lifecycle }.
//
// That made two different situations identical in the report:
//
//   a) the isolated run failed and a disposable Simulator may be left behind
//   b) the audit never reached the isolation step at all
//
// Both leave `status` undefined. Whoever reads the artifact has to guess, which
// is the same defect as an annotation that says "both failed" and names neither.

const AUDIT = readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8");

function isolationBlock() {
  const start = AUDIT.indexOf('report.nativeGestureIsolation = {');
  assert.ok(start > 0, "the isolation step must still exist");
  // Anchor on the catch, not on the throw: slicing at the first `throw error;`
  // would find the NEXT one in the file after the statement was deleted, which
  // made the "rethrows" assertion tautological - negative control B survived it.
  const catchAt = AUDIT.indexOf("  } catch (error) {", start);
  assert.ok(catchAt > 0, "the isolation call must be guarded");
  const bodyStart = AUDIT.indexOf("{", catchAt) + 1;
  // The catch body ends at the first line that closes it at method indent.
  const bodyEnd = AUDIT.indexOf("\n  }", bodyStart);
  return AUDIT.slice(start, bodyEnd > 0 ? bodyEnd : bodyStart + 600);
}

test("the isolation record starts in a state that is not a result", () => {
  const record = /report\.nativeGestureIsolation = \{([^}]*)\}/.exec(AUDIT);
  assert.ok(record, "the record must still be created in one place");
  assert.match(record[1], /status:\s*"in progress"/,
    "an absent status reads as a result; it must say the step has begun");
});

test("the success path still reports its exact wording", () => {
  assert.match(AUDIT, /report\.nativeGestureIsolation\.status = "passed all strict native tests";/,
    "the existing success wording must not change; older reports are compared against it");
});

test("the failure path records that it failed, rather than leaving it undefined", () => {
  const block = isolationBlock();
  assert.match(block, /catch \(error\)/, "the isolation call must be guarded");
  assert.match(block, /report\.nativeGestureIsolation\.status = "failed"/,
    "a failed isolated run must say so in the report");
  assert.match(block, /report\.nativeGestureIsolation\.outcome =/,
    "and keep the reason, since the report outlives the annotation");
});

test("the guard rethrows instead of swallowing", () => {
  const block = isolationBlock();
  assert.match(block, /throw error;/, "recording the outcome must not turn a failure into a pass");
  assert.match(block.trimEnd(), /throw error;$/, "and it must be the last thing the catch does");
});

test("the three states are distinct", () => {
  // in progress / passed / failed - a reader must be able to tell them apart.
  const states = [...AUDIT.matchAll(/nativeGestureIsolation\.status = "([^"]+)"/g)].map(m => m[1]);
  const declared = /status:\s*"([^"]+)"/.exec(/report\.nativeGestureIsolation = \{[^}]*\}/.exec(AUDIT)?.[0] ?? "")?.[1];
  const all = new Set([declared, ...states]);
  assert.ok(all.size >= 3, `expected at least three distinct states, found ${[...all].join(", ")}`);
  assert.ok(all.has("failed") && all.has("passed all strict native tests"),
    "the failure and success states must both be explicit");
});

test("the reason kept on failure is bounded to one line", () => {
  const block = isolationBlock();
  assert.match(block, /split\("\\n"\)\[0\]/, "a stack must not be stored as the outcome");
  assert.match(block, /slice\(0, \d+\)/, "and the stored reason must be bounded");
});
