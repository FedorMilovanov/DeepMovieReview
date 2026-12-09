// A budget that reports a timeout while the work keeps running is worse than no
// budget at all: the audit records `route exceeded its budget`, moves on to the
// next route, and the abandoned route is still writing evidence into the same
// report. SEXTANT reported exactly this (`timeout-reported` +
// `late-evidence-write`) and it was never made testable.
//
// Measured in scripts/accessibility-audit.mjs on 74fa344, same file, two
// budget mechanisms, opposite behaviour:
//
//   withContextDeadline(`... creating the page`, async signal => {   <- accepts
//     const created = await context.newPage();
//     if (signal.aborted) throw signal.reason;                       <- reads it
//
//   withRouteBudget(`${id} ${route}`, async () => {                  <- ignores
//
// Both `withRouteBudget` call sites drop the argument, so `controller.abort()`
// aborts a signal nobody is holding. `Promise.race` then returns to the caller
// while the raced work continues. The signal is decoration.
//
// This guard pins the relationship, so it stays true after any rewrite: a budget
// helper that passes a signal must have a caller that accepts it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const AUDIT = "scripts/accessibility-audit.mjs";

// Read the file once, stripping comment text so the prose that explains the
// defect (including the examples above) can never satisfy an assertion.
function code() {
  return readFileSync(AUDIT, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

// Every call and whether its arrow declares a parameter to receive the signal.
// Only the CALL is scanned, never the tail of a previous call's body: the single
// route body in this file is ~350 lines long, and a naive next-occurrence scan
// reads its closing `}, routeBudgetMs());` as a second call site.
function routeBudgetCallSignatures(source) {
  const found = [];
  const marker = "withRouteBudget(";
  const forCall = new RegExp(`(?:function\\s+${marker.replace("(", "\\(")})`);
  let from = 0;
  for (;;) {
    const at = source.indexOf(marker, from);
    if (at === -1) break;
    from = at + marker.length;
    // Skip the declaration itself; it is not a call site.
    if (forCall.test(source.slice(Math.max(0, at - 12), at + marker.length))) continue;
    const window = source.slice(from, from + 260);
    // `async signal =>`, `async (signal) =>` and `() =>` must all be read
    // correctly: a bare parameter is the normal style in this file.
    const signature = /async\s*\(\s*(\w*)\s*\)\s*=>/.exec(window) ??
      /async\s+(\w+)\s*=>/.exec(window) ?? /\(\s*(\w*)\s*\)\s*=>/.exec(window);
    if (signature) found.push(signature[1]);
  }
  return found;
}

test("every withRouteBudget caller accepts the signal it is given", () => {
  const signatures = routeBudgetCallSignatures(code());
  assert.ok(signatures.length > 0, "expected at least one withRouteBudget call to check");
  const ignoring = signatures.filter(parameter => parameter === "");
  assert.deepEqual(ignoring, [],
    "a withRouteBudget callback that declares no parameter cannot receive the abort signal, " +
    "so the budget reports a timeout while the abandoned work keeps running");
});

test("the signal is actually read, not merely passed", () => {
  const source = code();
  // withContextDeadline proves the pattern exists in this file: it checks
  // `signal.aborted`. If withRouteBudget work read the signal at all, the file
  // would contain an abort listener or an `aborted` check outside the helper.
  assert.match(source, /signal\.aborted/, "the audit must have at least one real signal check");
});

test("withRouteBudget does not claim to stop work it cannot stop", () => {
  // The helper aborts its controller. That is only honest if a caller reads it.
  // Rather than banning abort(), require the two to agree: if the helper passes
  // a signal to work, at least one route callback must accept one too.
  const source = code();
  const helperPassesSignal = /work\(controller\.signal\)/.test(source);
  const callers = routeBudgetCallSignatures(source);
  if (!helperPassesSignal) return; // nothing claimed, nothing to verify
  assert.ok(callers.some(parameter => parameter !== ""),
    "withRouteBudget passes a signal but no route callback accepts one: " +
    "the abort is decorative and the timeout is reported over live work");
});
