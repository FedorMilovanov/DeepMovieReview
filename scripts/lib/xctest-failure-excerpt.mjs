// xcodebuild streams its whole transcript to the job log, and the job log lives
// in artifact blob storage that a restricted reader cannot fetch (verified this
// session: `gh run view --log` and the artifacts API both resolve to
// productionresultssa*.blob.core.windows.net and fail). Annotations ARE reachable
// and hold ~1.6 KB, but the raw 16 KB tail is mostly compiling and linking, so
// pasting it there would spend the budget on lines that say nothing about the
// failure.
//
// Measured on 48205202712 (job 147968685879): the independent XCUITest failed
// with code 65 and the annotation could only say
//   XCUITest failed or timed out: {"code":65,...,"timeoutMs":900000}
// which names neither the failing test nor the assertion — the one thing the
// fallback exists to produce. Select the lines that carry a failure and bound
// them.
const FAILURE_LINE = new RegExp([
  /: error: /.source,                              // compiler and test diagnostics
  /failed \(\d+(?:\.\d+)? seconds\)/.source,       // XCTest case failure
  /^Failing tests:/.source,                        // XCTest summary
  /\*\* TEST (?:EXECUTE )?FAILED \*\*/.source,     // xcodebuild verdict
  // XCTest macro names run into their suffix (`XCTAssertTrue`), so a trailing
  // word boundary would silently reject the most common failure line.
  /\bXCT(?:Assert|Fail|Unwrap|Expectation)\w*\b/.source,
  /\b(?:Assertion Failure|fatal error)\b/.source,
  /Restarting after unexpected exit|crash/i.source,
].join("|"));

export function xctestFailureExcerpt(tail, { limit = 1400 } = {}) {
  const lines = String(tail ?? "").split(/\r?\n/)
    .filter((line) => FAILURE_LINE.test(line))
    // A passing run can echo an assertion string while compiling a test that
    // documents one; keep only the lines xcodebuild prints as diagnostics.
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return "";
  const unique = [...new Set(lines)];
  const joined = unique.join("\n");
  return joined.length <= limit ? joined : `${joined.slice(0, limit)}…`;
}
