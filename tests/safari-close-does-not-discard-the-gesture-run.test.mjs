import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Measured on run 48479524981 (head af486fd), job Native iOS Safari:
//
//   SafariDriver DELETE /session/05E80948-39B3-4852-BF07-964EA71CB6E7:
//     fetch failed  at request (native-safari.mjs:142)
//
// raised from the close() that runs immediately before XCUITest takes over
// normal MobileSafari. The step that failed was the one that closes the driver,
// so the whole native gesture half of the job was discarded - the half covering
// touch, scroll and post-scroll input.
//
// close() was `try { await request(...DELETE) } finally { stopDriver() }`. The
// finally kills the driver process unconditionally, so any socket a DELETE
// could use is already being torn down when it fails: the failure describes this
// function's own shutdown, not the page. Throwing on it converts a cleanup
// detail into a lost audit.

const SAFARI = readFileSync(new URL("../scripts/lib/native-safari.mjs", import.meta.url), "utf8");
const AUDIT = readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8");

function closeBody() {
  const match = /async close\(\) \{([\s\S]*?)\n {6}\},/.exec(SAFARI);
  assert.ok(match, "close() must still exist on the returned handle");
  return match[1];
}

test("closing the session cannot throw out of close()", () => {
  const body = closeBody();
  assert.match(body, /catch\s*\(/, "the DELETE needs a catch, not only a finally");
  assert.match(body, /finally\s*\{\s*stopDriver\(\)/,
    "the driver must still be stopped on every path");
});

test("the swallowed failure is recorded rather than silently dropped", () => {
  const body = closeBody();
  assert.match(body, /cleanupDiagnostic\s*=/, "the reason must be kept somewhere readable");
  assert.match(body, /process\.stderr\.write/, "and printed, so a driver that died early is visible");
});

test("close() reports what happened so the caller can keep it", () => {
  assert.match(closeBody(), /return cleanupDiagnostic/, "the diagnostic must be returned to the caller");
  assert.match(SAFARI, /get cleanupDiagnostic\(\)/, "and exposed on the handle");
});

test("the audit keeps the close diagnostic in its report", () => {
  assert.match(AUDIT, /report\.sessionCloseDiagnostic\s*=/,
    "a close that had to kill the driver is evidence and must survive in summary.json");
});

test("the audit still closes before the independent XCUITest runs", () => {
  // This ordering is the reason the failure mattered: XCUITest needs normal
  // MobileSafari, so the automation window must be gone first.
  const closeIndex = AUDIT.indexOf("await safari.close()");
  // Search for the CALL, not the declaration at line 171: the first textual
  // occurrence is `async function runNativeGestureOnIndependentSimulator()`,
  // which sorts before close() and would make this assertion meaningless.
  const callIndex = AUDIT.indexOf("await runNativeGestureOnIndependentSimulator()");
  assert.ok(closeIndex > 0 && callIndex > 0, "both steps must still be present");
  assert.ok(closeIndex < callIndex, "the driver must be closed before XCUITest drives MobileSafari");
});
