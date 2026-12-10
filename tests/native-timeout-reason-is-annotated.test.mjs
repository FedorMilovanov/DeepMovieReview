import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workflowError } from "../scripts/lib/audit-report.mjs";

// Measured on run 48552518365 (head f6d6c9c, job Native iOS Safari, step
// "Native iOS Safari on installed iPhone Simulator"): the annotation said only
//
//   XCUITest failed or timed out: {"code":null,"signal":"SIGTERM",
//                                   "timedOut":true,"timeoutMs":900000}
//
// and nothing else, although the xcodebuild tail and the XCTest failing
// assertions had both been printed to the step log. That log is not readable
// from where triage happens: the job-log endpoint redirects to blob storage and
// returns no body, and `gh run view --log` prints nothing. An annotation is the
// one channel that survives, so the reason for the timeout must be in it.
//
// These tests pin that the diagnostics reach the annotation channel and that a
// multi-line tail cannot split into several annotations or corrupt the command.

const GESTURE = readFileSync(new URL("../scripts/lib/ios-xctest-gesture.mjs", import.meta.url), "utf8");

test("the default title is unchanged, so every existing caller keeps its label", () => {
  assert.equal(workflowError("boom"), "::error title=Browser audit::boom");
});

test("a caller can name the surface it is reporting", () => {
  assert.match(workflowError("boom", "iOS Safari simulator"),
    /^::error title=iOS Safari simulator::boom$/);
});

test("a multi-line tail stays one annotation", () => {
  const tail = "error: test timed out\n    at NativeGestureTests.swift:88\nAssertion Failure";
  const command = workflowError(`tail: ${tail}`, "iOS Safari simulator");
  assert.doesNotMatch(command, /\n/, "an unescaped newline ends the workflow command early");
  assert.doesNotMatch(command, /\r/);
  assert.match(command, /%0A/, "newlines must be escaped, not dropped");
});

test("a literal percent is escaped before the newline substitution", () => {
  // Order matters: escaping "\n" first would leave real percents alone, but
  // escaping "%" after would corrupt the "%0A" that was just written.
  assert.equal(workflowError("100% done"), "::error title=Browser audit::100%25 done");
  assert.equal(workflowError("a%0Ab"), "::error title=Browser audit::a%250Ab",
    "an incoming %0A must not be mistaken for the escape this function writes");
});

test("the timeout diagnostic reaches the annotation, not only the step log", () => {
  // The tail is printed through console.error today; that is the bug. It must
  // also be sent through workflowError.
  const timeoutBlock = /if \(run\.timedOut \|\| run\.code !== 0\) \{[\s\S]*?\n    \}/.exec(GESTURE);
  assert.ok(timeoutBlock, "the timeout branch must still exist");
  assert.match(timeoutBlock[0], /workflowError\(/,
    "the tail is only printed to a log that cannot be fetched; it must also become an annotation");
  assert.match(timeoutBlock[0], /run\.tail/,
    "the annotation must carry the tail itself, not just a label");
});

test("the failing assertion reaches the annotation too", () => {
  const summaryBlock = /if \(primaryError && report\.xctestSummary\) \{[\s\S]*?\n    \}/.exec(GESTURE);
  assert.ok(summaryBlock, "the xctest summary branch must still exist");
  assert.match(summaryBlock[0], /workflowError\(/,
    "the assertion text is collected but, without this, never reaches the annotation");
  assert.match(summaryBlock[0], /testFailures|named/,
    "the annotation must carry the assertion the summary found");
});

test("the annotation payload is bounded so one failure cannot flood the run", () => {
  assert.match(GESTURE, /\.slice\(-1500\)/,
    "a 16 KB tail pasted whole would be truncated by GitHub anyway; bound it deliberately");
});
