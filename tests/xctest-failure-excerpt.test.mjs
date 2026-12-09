// A failing XCUITest must say WHICH test failed and on what assertion.
// Measured on 48205202712 (job 147968685879): the annotation carried
//   XCUITest failed or timed out: {"code":65,"signal":null,"timedOut":false,"timeoutMs":900000}
// and the 16 KB xcodebuild tail holding the failing test went to the job log,
// which lives in blob storage that a restricted reader cannot fetch. Annotations
// are reachable and hold ~1.6 KB, so the excerpt must be selective and bounded.
import assert from "node:assert/strict";
import test from "node:test";
import { xctestFailureExcerpt } from "../scripts/lib/xctest-failure-excerpt.mjs";

const FAILING_TAIL = [
  "CompileSwift normal arm64 /Users/runner/work/DeepMovieReview/xcode/DMRNativeUITests/MenuTests.swift",
  "Ld /Users/runner/work/DeepMovieReview/build/Debug-iphonesimulator/DMRNativeUITests.xctest/DMRNativeUITests normal",
  "/Users/runner/work/DeepMovieReview/xcode/DMRNativeUITests/MenuTests.swift:212: error: -[DMRNativeUITests testMenuOpens] : XCTAssertTrue failed - the navigation did not become visible",
  "Test Case '-[DMRNativeUITests testMenuOpens]' failed (12.345 seconds).",
  "Failing tests:",
  "\tDMRNativeUITests.testMenuOpens()",
  "** TEST EXECUTE FAILED **",
].join("\n");

test("the excerpt names the failing test, its file, line and assertion", () => {
  const excerpt = xctestFailureExcerpt(FAILING_TAIL);
  assert.match(excerpt, /MenuTests\.swift:212: error: -\[DMRNativeUITests testMenuOpens\]/);
  assert.match(excerpt, /XCTAssertTrue failed - the navigation did not become visible/);
  assert.match(excerpt, /Test Case '-\[DMRNativeUITests testMenuOpens\]' failed \(12\.345 seconds\)/);
  assert.match(excerpt, /Failing tests:/);
  assert.match(excerpt, /\*\* TEST EXECUTE FAILED \*\*/);
});

test("compiling and linking lines are not spent against the annotation budget", () => {
  const excerpt = xctestFailureExcerpt(FAILING_TAIL);
  assert.equal(excerpt.includes("CompileSwift"), false, "a compile line says nothing about the failure");
  assert.equal(excerpt.includes("Ld /Users"), false, "a link line says nothing about the failure");
});

test("the excerpt is bounded, so it cannot crowd out the rest of the annotation", () => {
  const huge = Array.from({ length: 400 }, (_, index) =>
    `File${index}.swift:${index}: error: XCTAssertTrue failed - case ${index}`).join("\n");
  const excerpt = xctestFailureExcerpt(huge, { limit: 400 });
  assert.ok(excerpt.length <= 401, `bounded, got ${excerpt.length}`);
  assert.ok(excerpt.endsWith("…"), "truncation is visible, not silent");
  assert.match(excerpt, /File0\.swift:0: error:/, "the first failure is kept, not the last");
});

test("identical lines are reported once", () => {
  const repeated = ["XCTAssertTrue failed - same", "XCTAssertTrue failed - same", "** TEST EXECUTE FAILED **"].join("\n");
  assert.equal(xctestFailureExcerpt(repeated), "XCTAssertTrue failed - same\n** TEST EXECUTE FAILED **");
});

test("a run with no failure line yields no excerpt rather than noise", () => {
  assert.equal(xctestFailureExcerpt("CompileSwift normal arm64 A.swift\nLd A normal"), "");
  assert.equal(xctestFailureExcerpt(""), "");
  assert.equal(xctestFailureExcerpt(undefined), "");
});
