import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { redactBarrierToken } from "../scripts/lib/ios-xctest-gesture.mjs";

// Run 48780366554 (head 8286ba4) was the first run where the XCTest timeout
// finally named its cause - the fix in 9d0b6dc doing its job:
//
//   iOS Safari simulator: xcodebuild timed out at 900000 ms; tail: ...
//     NSLocalizedDescription=The request timed out.
//     NSErrorFailingURLStringKey=http://127.0.0.1:55395/__dmr_native_ios_barrier
//       ?token=REDACTED-FIXTURE-NOT-A-SECRET
//
// The diagnostic is right and the token should not be in it. That token is a
// capability for the loopback proxy the test talks to, and an annotation is
// readable by anyone who can see the pull request. The fix that made failures
// legible also made one of them leak a secret.

const GESTURE = readFileSync(new URL("../scripts/lib/ios-xctest-gesture.mjs", import.meta.url), "utf8");

const REAL = "http://127.0.0.1:55395/__dmr_native_ios_barrier?token=REDACTED-FIXTURE-NOT-A-SECRET";

test("the token value is removed and the URL stays readable", () => {
  const redacted = redactBarrierToken(`NSErrorFailingURLStringKey=${REAL}`);
  assert.doesNotMatch(redacted, /REDACTED-FIXTURE-NOT-A-SECRET/, "the token must not survive");
  assert.match(redacted, /127\.0\.0\.1:55395/, "the host and port are what triage needs and must stay");
  assert.match(redacted, /__dmr_native_ios_barrier/, "the path identifies which barrier hung");
  assert.match(redacted, /token=<redacted>/);
});

test("later query parameters survive, so the stage is not lost", () => {
  const redacted = redactBarrierToken(`${REAL}&stage=scene-navigation`);
  assert.match(redacted, /stage=scene-navigation/, "the stage is the useful part of the query");
  assert.doesNotMatch(redacted, /REDACTED-FIXTURE/);
});

test("a token in the middle of a sentence is redacted without eating the rest", () => {
  const line = 'xcodebuild: error: The request timed out. (url="http://127.0.0.1:1/__dmr_native_ios_barrier?token=abc123")';
  const redacted = redactBarrierToken(line);
  assert.doesNotMatch(redacted, /abc123/, "quoting and punctuation must not defeat the redaction");
  // A naive /token=[^&]+/ swallows the closing quote and everything after it,
  // which turns a redaction into a second loss of evidence. Negative control B
  // survived the earlier version of this test for exactly that reason.
  assert.match(redacted, /"\)\s*$/, "the closing quote and parenthesis must survive");
  assert.match(redacted, /The request timed out\./, "the reason must survive");
});

test("text after a space-separated token is not swallowed", () => {
  const line = "barrier http://127.0.0.1:1/x?token=abc123 and the next words";
  const redacted = redactBarrierToken(line);
  assert.doesNotMatch(redacted, /abc123/);
  assert.match(redacted, /and the next words$/,
    "a token followed by a space ends at the space; eating the tail hides the evidence");
});

test("text without a token is left alone", () => {
  const plain = "error: test timed out\n    at NativeGestureTests.swift:88";
  assert.equal(redactBarrierToken(plain), plain, "a redactor that rewrites unrelated text hides evidence");
  assert.equal(redactBarrierToken(undefined), "");
});

test("both annotation payloads go through the redactor", () => {
  // `[^`]` stops at the nested backticks inside the timeout ternary, so matching
  // the template literal directly under-reports the first call. Take the whole
  // statement - from console.error( to the closing paren before the next
  // console.error or a blank line - and require redaction inside it.
  const statements = GESTURE.split(/console\.error\(workflowError\(/).slice(1);
  assert.ok(statements.length >= 2, "both failure annotations must still exist");
  for (const statement of statements) {
    const head = statement.slice(0, 600);
    assert.match(head, /redactBarrierToken\(/,
      `an annotation payload is emitted without redaction: ${head.slice(0, 90)}`);
  }
});
