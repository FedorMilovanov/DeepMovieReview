// A red gate must name its cause, and the name must match the verdict.
//
// Measured on 855dea0 (dependabot, firefox-390-4/page):
//
//   rendered contrast requires review: 0 ranges, 0 missing owners, tileLimit=true
//
// Three numbers, and the run was red for a reason those numbers cannot express.
// `pass` is computed from six inputs:
//
//   !missing.length && !failed.length && !tileLimit && !deferred.length
//     && !uncovered.length && ranges.length > 0
//
// but the message named only three of them (a filtered range count, missing and
// tileLimit). `failed`, `deferred`, `uncovered` and an empty `ranges` were
// invisible, so the log said "requires review" without saying what needed
// review - the same defect shape as every other one found this session: a gate
// that reports a failure it does not describe.
//
// The fix is one function, reasonsForFailure(), used by both the message and the
// assessment, so the two cannot drift apart.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reasonsForFailure } from "../scripts/lib/rendered-contrast.mjs";

const clean = { missing: [], failed: [], tileLimit: false, deferred: [], uncovered: [], ranges: [{ pass: true }] };

test("every input to pass is named when it fails", () => {
  // Each case must produce exactly one named reason: a condition that can turn
  // the gate red without appearing here would be invisible again.
  const cases = [
    [{ ...clean, missing: [1] }, /missing owners=1/],
    [{ ...clean, failed: [1, 2] }, /failed ranges=2/],
    [{ ...clean, tileLimit: true }, /tile limit reached/],
    [{ ...clean, deferred: [1] }, /deferred still-settling=1/],
    [{ ...clean, uncovered: [1, 2, 3] }, /uncovered owners=3/],
    [{ ...clean, ranges: [] }, /no text ranges measured/],
  ];
  for (const [input, expected] of cases) {
    const reasons = reasonsForFailure(input);
    assert.equal(reasons.length, 1, `expected exactly one reason for ${JSON.stringify(input)}: ${reasons}`);
    assert.match(reasons[0], expected);
  }
});

test("a clean assessment produces no reasons", () => {
  assert.deepEqual(reasonsForFailure(clean), [],
    "a passing assessment must not invent a reason");
});

test("the observed dependabot message now names a real cause", () => {
  // The exact shape from the log: 0 filtered ranges, 0 missing, tileLimit set.
  const observed = { ...clean, tileLimit: true, ranges: [] };
  const reasons = reasonsForFailure(observed);
  assert.ok(reasons.includes("tile limit reached"), reasons.join(","));
  // ranges: [] is also a failure, and it is now stated rather than implied by a 0.
  assert.ok(reasons.includes("no text ranges measured"), reasons.join(","));
  assert.notEqual(reasons.join(","), "tileLimit=true",
    "the message must not be a variable dump");
});

test("the failure message is built from the shared reason list", () => {
  // Drift guard: the audit must call reasonsForFailure, not rebuild a message.
  const audit = readFileSync("scripts/accessibility-audit.mjs", "utf8");
  const line = audit.split("\n").find(entry => entry.includes("requires review")) ?? "";
  assert.ok(line.length > 0, "the failure message must exist");
  assert.match(line, /assessment\.failures/,
    "the message must come from the assessment's own reason list: " + line.trim());
  assert.doesNotMatch(line, /tileLimit=\$\{/,
    "the hand-built subset that hid four conditions must be gone");
});

test("the assessment stores the same reasons it reports", () => {
  const source = readFileSync("scripts/lib/rendered-contrast.mjs", "utf8");
  assert.match(source, /failures:\s*reasonsForFailure\(/,
    "the assessment must record the reason list, not only the boolean");
});
