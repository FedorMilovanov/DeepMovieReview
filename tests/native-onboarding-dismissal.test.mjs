// The native onboarding dismissal must be waited for, not sampled once.
//
// Measured on run 48305716252, job `Native iOS Safari` (job 148309480495),
// native-gesture summary, xcodebuild tail:
//
//   Test Case '-[NativeGestureUITests.NativeGestureTests testNativeScrollAndRail]'
//     t = 19.19s Tap "xmark.circle.fill" Button
//     t = 20.04s     Wait for com.apple.mobilesafari to idle
//   NativeGestureTests.swift:42: error: XCTAssertFalse failed -
//     "Safari native onboarding remained visible after a real Close tap"
//   Test Case ... failed (31.123 seconds)
//
// The assertion read `safariOnboarding.exists` on the statement immediately after
// `tap()`. A real tap is asynchronous with respect to Safari's own dismissal, so
// that read measures the Swift statement after the tap, not the app. The cost was
// not one flaky check: `continueAfterFailure = false`, so the run ended before any
// evidence existed - `menuNavigations: []`, `events: []` in the same summary.
//
// What this test guards is the property, stated so it can fail:
//   a single instantaneous `.exists` read after `tap()` must not come back.
//
// It is deliberately a text guard on a Swift file, because no Swift toolchain
// exists in this project's lint/test environment (Linux CI). That is a real limit
// and it is stated here rather than hidden: this test cannot prove the Swift
// compiles. It can prove the specific defect pattern is absent, and the negative
// control below proves it would notice the pattern's return.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const TESTS = new URL("../scripts/ios-native-ui/Tests/NativeGestureTests.swift", import.meta.url);

/** The exact shape that failed: tap, then an immediate existence assertion. */
const INSTANT_AFTER_TAP = /\.tap\(\)\s*\n\s*XCTAssert(?:True|False)\([^)]*\.exists/;

test("onboarding dismissal is waited for, not sampled once", () => {
  const source = readFileSync(TESTS, "utf8");
  assert.doesNotMatch(source, INSTANT_AFTER_TAP,
    "a tap followed by an immediate .exists assertion measures the test, not the app");
  // Positive side: the dismissal must be asserted through an expectation that
  // waits for `exists == false`, and the predicate must really be that one.
  assert.match(source, /XCTNSPredicateExpectation\(predicate: \w+/,
    "the dismissal must be expressed as an XCTNSPredicateExpectation");
  assert.match(source, /NSPredicate\(format: "exists == false"\)/,
    "the waited predicate must be exists == false, not an unrelated condition");
  assert.match(source, /XCTWaiter\(\)\.wait\(for: \[gone\], timeout: \d+\)/,
    "the expectation must be waited for with a bounded timeout");
  // And it must still fail closed: a wait that times out is a failure, not a skip.
  assert.match(source, /XCTAssertEqual\(XCTWaiter\(\)\.wait/,
    "a dismissal that never happens must fail the run");
});

test("the tap and the fail-closed policy are still there", () => {
  const source = readFileSync(TESTS, "utf8");
  assert.match(source, /closeSafariOnboarding\.tap\(\)/,
    "the real native tap is the point of the test and must not be replaced by a state hack");
  assert.match(source, /continueAfterFailure = false/,
    "the strict policy stays: the first real failure must end the test");
});

test("negative control: the guard notices the pattern coming back", () => {
  const source = readFileSync(TESTS, "utf8");
  // Rebuild the shape that failed and confirm the pattern matches it. Without
  // this, the assertion above could be vacuous - it would pass on a file where
  // nobody ever wrote the bug in the first place.
  const broken = source.replace(
    /closeSafariOnboarding\.tap\(\)[\s\S]*?"Safari native onboarding remained visible 10 s after a real Close tap"\)/,
    "closeSafariOnboarding.tap()\n            XCTAssertFalse(safariOnboarding.exists,\n                \"Safari native onboarding remained visible after a real Close tap\")");
  assert.notEqual(broken, source, "the fixed block must be present to be revertible");
  assert.match(broken, INSTANT_AFTER_TAP,
    "the guard's pattern must match the exact code that failed on 48305716252");
});
