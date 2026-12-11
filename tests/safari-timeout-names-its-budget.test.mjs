import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boundRequestTimeout, safariRequestTimeout } from "../scripts/lib/native-safari.mjs";

// Measured on run 48863296931 (head 8ca0416), job Native iOS Safari:
//
//   SafariDriver POST /session/9A9C9643-.../execute/sync:
//     The operation was aborted due to timeout
//
// Two opposite situations produce exactly those words:
//
//   a) the per-path ceiling (safariRequestTimeout) is too low,
//   b) an outer deadline gave this call less time than the path needs.
//
// Raising a ceiling fixes (a) and does nothing for (b); correcting the caller
// fixes (b) and does nothing for (a). An error that cannot tell them apart
// costs a triage round trip, which is the same defect as the contrast gate that
// named three of its six failure conditions and the AggregateError that said
// "both failed" and named neither.

const SAFARI = readFileSync(new URL("../scripts/lib/native-safari.mjs", import.meta.url), "utf8");

test("the two budgets are actually different", () => {
  const ceiling = safariRequestTimeout("/session/x/execute/sync");
  assert.ok(Number.isFinite(ceiling) && ceiling > 0, "the path ceiling must be a positive number");
  const squeezed = boundRequestTimeout("/session/x/execute/sync", Date.now() + 1000);
  assert.ok(squeezed < ceiling, "an outer deadline must be able to hand this call less than its ceiling");
  assert.ok(squeezed <= 1001 && squeezed >= 1, `an outer deadline of 1000 ms must not yield ${squeezed} ms`);
});

test("the error message names the budget it used", () => {
  // The thrown message is `...(budget ${remaining} ms from ${budgetSource})`.
  assert.ok(SAFARI.includes("(budget ") && SAFARI.includes(" ms from "),
    "the elapsed budget and its origin must both appear in the thrown message");
  assert.ok(SAFARI.includes("ms from ${budgetSource})"),
    "the origin must be interpolated, not a fixed word");
});

test("the source is chosen from whether a deadline was supplied", () => {
  assert.match(SAFARI, /Number\.isFinite\(deadline\)\s*\?\s*"outer deadline"\s*:\s*"path ceiling"/,
    "a finite deadline and an absent one are different causes and must be labelled differently");
});

test("both labels survive, so neither case can silently become the other", () => {
  assert.ok(SAFARI.includes('"outer deadline"'));
  assert.ok(SAFARI.includes('"path ceiling"'));
});

test("the message still starts with the call that failed", () => {
  assert.ok(SAFARI.includes("`SafariDriver ${method} ${path}: ${error.message}"),
    "the prefix must stay: runs are searched by driver call");
});

test("the structured cause is still attached", () => {
  const afterBudget = SAFARI.slice(SAFARI.indexOf("ms from ${budgetSource})"));
  const window = afterBudget.slice(0, 120);
  assert.ok(window.includes("{ cause: error })"),
    "naming the budget must not replace the underlying error for programmatic readers");
});

test("a deadline already in the past is floored, not negative", () => {
  const past = boundRequestTimeout("/session/x/execute/sync", Date.now() - 60000);
  assert.ok(past >= 1, `an expired deadline must floor at 1 ms, not ${past}`);
});
