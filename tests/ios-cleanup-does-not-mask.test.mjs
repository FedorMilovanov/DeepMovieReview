// Cleanup must never stand in for the failure it runs after.
//
// Measured on CI run 47924552060, `Native iOS Safari`: after SafariDriver failed,
// the independent XCUITest fallback never started, because the preference restore
// that runs first threw
//   spawnSync xcrun ETIMEDOUT  (scripts/lib/simulator-automation.mjs restore -> read)
// and the annotation named that cleanup instead of the driver failure. This file
// pins the two properties that fix it: the restore is still attempted and still
// reported, and a restore failure does not prevent the work that follows.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulatorAutomation } from "../scripts/lib/simulator-automation.mjs";

const UDID = "01234567-89ab-cdef-0123-456789abcdef";

test("a restore whose device read hangs really does throw, so callers must guard it", () => {
  // The preference is ours to restore, and the read on the way back fails. This
  // is the exact measured shape: spawnSync xcrun ETIMEDOUT out of restore().
  // Reads succeed until the enable path is done; then the read on the way back
  // hangs, exactly as on the cold runner.
  let reads = 0;
  const run = (_xcrun, args) => {
    if (args[4] === "read") {
      reads++;
      if (reads > 2) throw new Error("spawnSync xcrun ETIMEDOUT");
      return reads === 1 ? "0\n" : "1\n";   // originally off, enabled by us
    }
    return "";                               // the write
  };
  const automation = simulatorAutomation(UDID, { ci: true, run });
  assert.equal(automation.enabled, true);
  assert.throws(() => automation.restore(), /ETIMEDOUT/,
    "restore throws when the device read fails — which is why the audit must guard it");
});

test("the audit records a restore failure instead of aborting the fallback", () => {
  // Asserted on the source because the behaviour lives in a macOS-only script
  // this sandbox cannot execute: an unguarded automation.restore() before
  // `report.nativeGestureIsolation = ...` is exactly the shape that masked the
  // driver failure in run 47924552060.
  const source = readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8");
  const fallback = source.slice(source.indexOf("async function runNativeGestureOnIndependentSimulator"));
  const restoreAt = fallback.indexOf("automation.restore()");
  const isolationAt = fallback.indexOf("report.nativeGestureIsolation");
  assert.ok(restoreAt > -1 && isolationAt > -1, "both markers must exist");
  const window = fallback.slice(Math.max(0, restoreAt - 700), restoreAt + 200);
  assert.match(window, /try\s*\{/, "the restore must be inside a try");
  assert.match(window, /catch/, "the restore must have a catch that records, not rethrows");
  assert.match(window, /automationPreferenceRestoreError|failures\.push/, "the failure must still be recorded");
});
