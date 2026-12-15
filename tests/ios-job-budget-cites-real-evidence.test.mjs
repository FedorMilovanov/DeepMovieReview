import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The comment above `const timeoutMs = 15 * 60 * 1000;` used to justify that
// ceiling like this:
//
//   "tests/ci-ios-budget.test.mjs counts TWO attempts - 2 x (480 s boot + this
//    + 5 s grace) + 900 s overhead = 62 of the job's 75 minutes."
//
// Two things were wrong with it. The file it cites does not exist, and the job
// is not 75 minutes: `native-ios` in ci.yml declares timeout-minutes: 50.
// A comment that cites a test that is not there is false evidence, and the
// arithmetic was never checked against the real cap.
//
// This test reads the numbers from the files that own them and fails when the
// declared worst case no longer fits inside the job.

const CI = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const GESTURE = readFileSync(new URL("../scripts/lib/ios-xctest-gesture.mjs", import.meta.url), "utf8");
const FRESH = readFileSync(new URL("../scripts/lib/ios-fresh-simulator.mjs", import.meta.url), "utf8");

// --- the numbers, read from their source ---------------------------------

function ciJobBlock(name) {
  const lines = CI.split("\n");
  const start = lines.findIndex(line => new RegExp(`^  ${name}:\\s*$`).test(line));
  assert.ok(start >= 0, `job ${name} must exist in ci.yml`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^  [A-Za-z0-9_-]+:\s*$/.test(lines[i])) { end = i; break; }
  }
  return lines.slice(start, end).join("\n");
}

const IOS_JOB = ciJobBlock("native-ios");
const jobCapMinutes = Number(/^\s{4}timeout-minutes:\s*(\d+)/m.exec(IOS_JOB)?.[1]);
const xcuitestCeilingMs = Number(/const timeoutMs = (\d+) \* 60 \* 1000;/.exec(GESTURE)?.[1]) * 60 * 1000;
const bootCeilingMs = Number(/simctl"?,? ?"bootstatus[^\n]*timeout:\s*(\d+)/.exec(FRESH)?.[1]);

test("the numbers are read from their owners, not restated here", () => {
  assert.ok(Number.isFinite(jobCapMinutes), "the job cap must be readable from ci.yml");
  assert.ok(Number.isFinite(xcuitestCeilingMs) && xcuitestCeilingMs > 0, "the XCTest ceiling must be readable");
  assert.ok(Number.isFinite(bootCeilingMs) && bootCeilingMs > 0, "the bootstatus ceiling must be readable");
});

test("the comment no longer cites a file that does not exist", () => {
  assert.doesNotMatch(GESTURE, /tests\/ci-ios-budget\.test\.mjs/,
    "a citation of a missing test is false evidence");
  assert.doesNotMatch(GESTURE, /job's 75 minutes/,
    "the job is not 75 minutes; the comment must not say so");
});

test("the single-attempt path fits inside the job cap", () => {
  // This is what the branch actually does: one boot, one xcodebuild test.
  const graceMs = 5000;
  const oneAttemptMs = bootCeilingMs + xcuitestCeilingMs + graceMs;
  const pathMs = oneAttemptMs + 900000; // 900 s of job overhead
  const capMs = jobCapMinutes * 60 * 1000;
  assert.ok(pathMs <= capMs,
    `the ordinary path is ${Math.round(pathMs / 60000)} min against a ${jobCapMinutes} min cap`);
});

// The narrow retry does NOT fit, and this test records that instead of hiding
// it. It needs xcodebuild exit 65 with timedOut:false and exactly one specific
// assertion; every failure observed on this branch was timedOut:true with
// SIGTERM or SIGKILL, so it has never fired. If the retry criteria ever widen,
// the job dies mid-run with no evidence, which is what this number is for.
test("the two-attempt path is documented as exceeding the cap, not only fixed", () => {
  const graceMs = 5000;
  const worstCaseMs = 2 * (bootCeilingMs + xcuitestCeilingMs + graceMs) + 900000;
  const capMs = jobCapMinutes * 60 * 1000;
  assert.ok(worstCaseMs > capMs,
    "if this now fits, the job cap was raised: update the comment to say so");
  const overflow = Math.round((worstCaseMs - capMs) / 60000);
  // The comment wraps, so "11" and "minutes" are often on different lines.
  assert.match(GESTURE, new RegExp(`by\\s+${overflow}[\\s\\S]{0,24}minutes`),
    `the comment must state that the retry path overruns the ${jobCapMinutes} min cap by ${overflow} min`);
});

test("the retry path that makes two attempts real still exists", () => {
  // If the two-attempt path is ever removed, the arithmetic above becomes
  // pessimistic rather than wrong - but it should not silently stay.
  assert.match(FRESH, /export async function withFreshGestureSimulator/, "the isolated retry must still exist");
  assert.match(readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8"),
    /withFreshGestureSimulator\(/,
    "and still be reachable from the audit");
});
