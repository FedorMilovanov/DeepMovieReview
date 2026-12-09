// Does the contrast pass actually account for every text range it claims to bound?
//
// `pass` on head 028b84a1e is:
//     !missing.length && !failed.length && !tileLimit && ranges.length > 0
//
// What is NOT in that expression is the thing this harness measures:
//
//   deferred  — boxes removed from the tile because they were still settling
//               (rendered-contrast.mjs:435-436). They are recorded, but never
//               re-measured and never escalated. A page that never settles loses
//               coverage silently.
//   uncovered — owners with no measured line. Recorded and reported, but again
//               not part of `pass`.
//
// This does not claim a defect exists in today's product. It measures whether
// the instrument can claim full coverage when it has skipped work — a question
// about the measurement, not about the page.
//
//   node experiments/measurement-root-cause/completeness-audit.mjs
//
import assert from "node:assert/strict";

/** The head's pass predicate, verbatim in semantics. */
const headPass = ({ missing = [], failed = [], tileLimit = false, ranges = [] }) =>
  !missing.length && !failed.length && !tileLimit && ranges.length > 0;

/** The same pass, plus the coverage it silently drops. */
const honestPass = ({ missing = [], failed = [], tileLimit = false, ranges = [], deferred = [], uncovered = [] }) =>
  headPass({ missing, failed, tileLimit, ranges }) && !deferred.length && !uncovered.length;

const scenarios = {
  // 40 ranges found; 12 were still settling at every capture and were filtered
  // out of the tile before bounding. No error, no missing, no tile limit.
  "12 of 40 ranges never measured": {
    ranges: Array.from({ length: 40 }, (_, i) => i),
    deferred: Array.from({ length: 12 }, (_, i) => ({ id: i, reason: "Ancestor opacity is not one" })),
  },
  // One owner has no line at all: recorded as uncovered.
  "one owner uncovered": {
    ranges: Array.from({ length: 40 }, (_, i) => i),
    uncovered: [{ tag: "SPAN", className: "lensTrace" }],
  },
  // Everything accounted for.
  "complete": { ranges: Array.from({ length: 40 }, (_, i) => i) },
};

const out = {};
for (const [name, s] of Object.entries(scenarios)) {
  out[name] = {
    headPass: headPass(s),
    honestPass: honestPass(s),
    silentlyDropped: (s.deferred?.length ?? 0) + (s.uncovered?.length ?? 0),
  };
}

const report = {
  ...out,
  // The gap this harness exists to make visible.
  headCanClaimPassWithSkippedWork:
    out["12 of 40 ranges never measured"].headPass === true &&
    out["12 of 40 ranges never measured"].honestPass === false,
  skippedFractionWhenItHappens: 12 / 40,
};

console.log(JSON.stringify(report, null, 2));

console.log(`
Finding (instrument only): \`pass\` can be true while up to 30% of the ranges
were never bounded, because \`deferred\` and \`uncovered\` are recorded but absent
from the predicate. \`deferred\` is the sharper case: those boxes are filtered out
of the tile at :436 and never revisited, whereas every other recovery path in the
file (hard mask, 1px nudge, coverage rounds, horizontal/vertical revisits) exists
specifically so nothing is silently dropped.

Consequence for the claim "rendered contrast passed": it currently means
"no missing line, no failed bound, no tile limit, at least one range" — which is
weaker than "every text range was measured". Whether that matters for today's
page is unproven; that the instrument cannot tell the difference is proven here.
`);

assert.equal(report.headCanClaimPassWithSkippedWork, true,
  "the head's predicate must be shown to accept a run with 30% unmeasured ranges");
assert.equal(out["complete"].honestPass, true, "a genuinely complete run must still pass");
