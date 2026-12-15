import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Run 48526216871 (Native iOS Safari, 242279d) failed with
//   XCUITest failed or timed out: {"code":65,"signal":null,"timedOut":false,...}
// That annotation names an exit code and nothing else: it does not say which
// assertion failed or why. The failing assertion's own words live in
// report.xctestSummary, which the failure path collected - and then only wrote
// into summary.json, a 326 MB artifact in blob storage.
//
// This is the same defect that was already fixed twice in this audit for the
// xcodebuild tail and the settle diagnostics: captured, stored, never printed.

const GESTURE = readFileSync(new URL("../scripts/lib/ios-xctest-gesture.mjs", import.meta.url), "utf8");

test("the failing assertion is printed, not only stored in the artifact", () => {
  assert.match(GESTURE, /XCTest failing assertions/,
    "the failure path must open a group naming the assertions");
  assert.match(GESTURE, /failureText/,
    "the printed text must be the assertion's own message");
  assert.match(GESTURE, /testName/,
    "the printed text must say which test failed");
});

test("the print happens on the failure path, after the summary is collected", () => {
  const collected = GESTURE.indexOf('report.xctestSummary = JSON.parse(result.stdout)');
  const printed = GESTURE.indexOf("XCTest failing assertions");
  assert.ok(collected > 0 && printed > 0, "both the collection and the print must exist");
  assert.ok(printed > collected,
    "the summary has to be collected before it can be printed");
  assert.match(GESTURE, /if \(primaryError && report\.xctestSummary\)/,
    "printing anything on a clean run would be noise; it must be gated on the failure");
});

test("a summary with no failures says so instead of printing nothing", () => {
  assert.match(GESTURE, /summary reported no testFailures/,
    "an empty summary must be distinguishable from a print that never ran");
});

test("the summary is still preserved in the report for the artifact", () => {
  assert.match(GESTURE, /report\.xctestSummary = JSON\.parse/,
    "printing must be additive, not a replacement for the stored evidence");
});
