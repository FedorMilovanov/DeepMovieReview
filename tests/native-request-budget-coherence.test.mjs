// A budget cannot bound a request that outlives it.
//
// Measured on run 48391913625 (commit 5abf973), job `Native iOS Safari`:
//
//   SafariDriver POST /session/.../execute/sync: The operation was aborted
//     due to timeout
//     at request (scripts/lib/native-safari.mjs:101:13)
//     at async waitForStableNativeTarget (scripts/lib/native-safari.mjs:31:20)
//     at async scripts/ios-safari-audit.mjs:330:17
//
// waitForStableNativeTarget runs an outer deadline loop (`timeout = 45000`) and
// checks `now() < deadline` BETWEEN reads. A single read can take up to the
// request timeout for `/execute/sync`, which is 60000 ms. So on the first slow
// read the outer budget is exceeded by 15 s, and the failure arrives as a thrown
// driver error instead of the loop's own named "not stable" outcome - which is
// the entire reason the budget exists.
//
// This is the same defect shape as withRouteBudget (fixed in 48935ff): a timeout
// that reports over work it cannot interrupt. Here the numbers are knowable
// statically, so the relationship can be pinned instead of discovered in a log.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const NATIVE = "scripts/lib/native-safari.mjs";

function source() {
  return readFileSync(NATIVE, "utf8");
}

test("a request bound by a budget never outlives it", async () => {
  // Behaviour, not text: the arithmetic that decides a request's timeout is a
  // pure function, so it can be exercised directly.
  const { boundRequestTimeout, safariRequestTimeout } = await import("../scripts/lib/native-safari.mjs");
  const NOW = 1_000_000;
  const path = "/session/id/execute/sync";
  const ceiling = safariRequestTimeout(path);
  assert.equal(ceiling, 60000, "the raw per-path ceiling is unchanged");

  // No deadline: the path ceiling applies, as before.
  assert.equal(boundRequestTimeout(path, undefined, NOW), ceiling);

  // A budget with 45 s left must cut the request to 45 s, not leave it at 60 s.
  assert.equal(boundRequestTimeout(path, NOW + 45000, NOW), 45000,
    "a read must not be allowed to outlive the budget that wraps it");

  // A budget larger than the ceiling still uses the ceiling: the bound is a min.
  assert.equal(boundRequestTimeout(path, NOW + 900000, NOW), ceiling);

  // A deadline already passed aborts immediately instead of becoming a no-op.
  assert.equal(boundRequestTimeout(path, NOW - 5000, NOW), 1);
});

test("the readiness loop forwards its remaining budget to each read", () => {
  // The structural fix, independent of the numbers: the read must be told how
  // much time is left, so a slow driver is cut at the budget rather than after
  // it. Without a deadline argument the loop can only check between reads.
  const text = source();
  const loop = /while \(now\(\) < deadline\) \{[\s\S]*?\n  \}/.exec(text)?.[0] ?? "";
  assert.ok(loop.length > 0, "the readiness loop must exist");
  assert.match(loop, /read\(deadline\)/,
    "the loop must pass its deadline to each read, or it can only bound how many reads happen");
});

test("the transport honours a caller-supplied deadline", () => {
  // Both halves must agree: the loop passes a deadline, and request() narrows
  // its own per-path ceiling to whatever is left. One without the other is a
  // signal that nobody reads - the same shape as the withRouteBudget defect.
  const text = source();
  assert.match(text, /async function request\([^)]*deadline/,
    "request must accept a deadline to narrow its ceiling");
  assert.match(text, /boundRequestTimeout\(path,\s*deadline\)/,
    "request must compute its timeout through the budget-aware bound, not from the path ceiling alone");
  assert.match(text, /execute:\s*\(script,\s*deadline\)\s*=>/,
    "execute must forward the deadline into request, or the narrowing never happens");
});

test("every readiness caller forwards the deadline it is given", async () => {
  // The half-fix measured on 1859ddc: waitForStableNativeTarget passed a deadline
  // to `read`, and both callers were written `() => safari.execute(...)`, so the
  // argument was dropped and request() fell back to the full 60 s ceiling inside
  // a 45 s budget. The run failed exactly as before, at the same command.
  //
  // A transport that accepts a deadline is worthless if its callers discard it,
  // so the call sites are checked as a set: every callback handed to
  // waitForStableNativeTarget must accept the deadline, and every safari.execute
  // inside one must pass it on.
  const { readFileSync } = await import("node:fs");
  const audit = readFileSync("scripts/ios-safari-audit.mjs", "utf8");
  const callbacks = [...audit.matchAll(/waitForStableNativeTarget\(([^=)]*)=>\s*safari\.execute\(/g)];
  assert.ok(callbacks.length > 0, "expected readiness call sites in the audit");
  const discarding = callbacks.filter(match => match[1].trim() === "");
  assert.deepEqual(discarding.length, 0,
    "a readiness callback that declares no parameter cannot forward the budget deadline");

  // And the forwarding must reach execute, not stop at the arrow.
  const forwarded = [...audit.matchAll(/waitForStableNativeTarget\(deadline =>[\s\S]*?\`, deadline\)\)/g)];
  assert.equal(forwarded.length, callbacks.length,
    `${callbacks.length} readiness callbacks but only ${forwarded.length} forward the deadline into execute`);
});
