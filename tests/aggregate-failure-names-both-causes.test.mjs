import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Measured on run 48849788983 (head 6b31ba6), job Native iOS Safari:
//
//   AggregateError: Fresh Simulator test and cleanup both failed
//     at withFreshGestureSimulator (ios-fresh-simulator.mjs:71)
//
// Two things failed and neither was named. The annotation path prints
// error.message, and AggregateError keeps its reasons in .errors, so the one
// place a reader looks said "both failed" and stopped there. The primary error
// says why the run failed; the cleanup error says why a disposable Simulator
// was left behind. Those need different fixes, and the message merged them into
// a single unhelpful sentence.

const FRESH = readFileSync(new URL("../scripts/lib/ios-fresh-simulator.mjs", import.meta.url), "utf8");

function aggregateStatement() {
  const start = FRESH.indexOf("throw new AggregateError(");
  assert.ok(start > 0, "the aggregate failure must still exist");
  // The message ends with "; cleanup: ..." inside the template literal, so the
  // first ";" is not the end of the statement. Take the whole branch.
  const end = FRESH.indexOf("\n  }", start);
  return FRESH.slice(start, end > 0 ? end : start + 600);
}

test("the aggregate names the test failure and the cleanup failure", () => {
  const statement = aggregateStatement();
  assert.match(statement, /test: \$\{describe\(primaryError\)\}/,
    "the primary error is why the run failed and must be in the message");
  assert.match(statement, /cleanup: \$\{describe\(cleanupError\)\}/,
    "the cleanup error is why the device was left behind and must be in the message");
});

test("the structured reasons are still attached for programmatic readers", () => {
  assert.match(aggregateStatement(), /new AggregateError\(\[primaryError, cleanupError\]/,
    "putting the causes in the message must not replace the .errors array");
});

test("a multi-line cause is reduced to one readable line", () => {
  // An XCUITest failure message can be a stack; pasting it whole would bury the
  // second cause and be truncated by the annotation anyway.
  const body = /const describe = error => [^;]+;/.exec(FRESH)?.[0] ?? "";
  assert.ok(body, "describe must be a single statement");
  assert.match(body, /split\("\\n"\)\[0\]/, "only the first line of each cause belongs in the summary");
  assert.match(body, /slice\(0, \d+\)/, "and each cause must be bounded");
});

test("the evaluating form still produces the two names", () => {
  // Run the real describe() against representative errors.
  const source = /const describe = error => ([^;]+);/.exec(FRESH)?.[1];
  assert.ok(source, "describe must be a single expression");
  const describe = new Function("error", `return ${source};`);
  assert.equal(describe(new Error("XCUITest failed or timed out: {\"signal\":\"SIGTERM\"}")),
    "XCUITest failed or timed out: {\"signal\":\"SIGTERM\"}");
  assert.equal(describe(new Error("first line\nsecond line")), "first line",
    "a stack must not leak into the one-line summary");
  assert.equal(describe({ message: "" }), "");
});

test("the message is still recognisable to anyone reading older runs", () => {
  assert.match(FRESH, /Fresh Simulator test and cleanup both failed/,
    "the prefix must stay, so this failure is searchable across runs");
});
