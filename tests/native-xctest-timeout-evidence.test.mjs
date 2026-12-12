// A timed-out xcodebuild must say what it was doing when it was killed.
//
// Measured on CI run 48029539334 (`Native iOS Safari`, 0c53767): the audit
// reported
//   XCUITest failed or timed out: {"code":null,"signal":"SIGTERM","timedOut":true}
// and nothing else. runXcodebuild had already captured the last 16 KB of stdout
// and stderr into `run.tail` and stored it at report.xcodebuild.tail — then never
// printed it. The artifact holding summary.json is in blob storage this sandbox
// cannot reach, so the one piece of evidence that says whether the deadline went
// to compiling, booting, or the test itself was captured and unreachable.
//
// This is the third instance of the same bug in this audit: the settle
// diagnostics (20b18bc) and the settle abort path were the first two.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const GESTURE = new URL("../scripts/lib/ios-xctest-gesture.mjs", import.meta.url);
const AUDIT = new URL("../scripts/ios-safari-audit.mjs", import.meta.url);
const DISCOVERY = new URL("../scripts/lib/simctl-devices.mjs", import.meta.url);

test("the captured xcodebuild tail is printed, not only stored", () => {
  const source = readFileSync(GESTURE, "utf8");
  assert.match(source, /tail\s*=\s*\(tail\s*\+\s*chunk\.toString\(\)\)\.slice\(-16000\)/,
    "runXcodebuild must still capture a bounded tail");
  assert.match(source, /report\.xcodebuild\s*=\s*\{\s*\.\.\.report\.xcodebuild,\s*\.\.\.run\s*\}/,
    "the run result must still be stored in the report");
  // The tail is 16 KB of build output and would swamp a workflow annotation, so
  // printing it is separate from the assertion message. It must reach the job
  // log somewhere, or the capture is decoration.
  assert.match(source, /console\.(error|log)\([^)]*tail/,
    "the captured xcodebuild tail must reach the job log");
});

test("a timeout names the deadline it exhausted", () => {
  const source = readFileSync(GESTURE, "utf8");
  // The bare JSON {code,signal,timedOut} does not say which of four phases ran
  // out, nor against what ceiling.
  assert.match(source, /timedOut[^\n]*timeoutMs|timeoutMs[^\n]*timedOut/,
    "a timeout must be reported together with its deadline");
});

test("the XCTest ceiling fits inside the job budget with room to report", () => {
  // The ceiling was a guess (11 min) that CI hit at exactly that value three
  // times, twice recorded in docs/90 and docs/92 and once on run 48029539334.
  // Pin the relationship instead of the number: it must fit the job's own cap
  // and leave time for the evidence-publishing steps that run after it, which
  // took 73 s + 3 s + 2 s + 11 s on that run.
  const source = readFileSync(GESTURE, "utf8");
  const ceilingMinutes = Number(source.match(/const timeoutMs = (\d+) \* 60 \* 1000;/)?.[1]);
  assert.ok(Number.isFinite(ceilingMinutes), "the XCTest ceiling must be readable as whole minutes");

  const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  // Find the job block that runs the audit, then that block's own cap. Scanning
  // forward from the script name finds the NEXT job's timeout instead.
  const lines = workflow.split("\n");
  const auditAt = lines.findIndex((line) => line.includes("node scripts/ios-safari-audit.mjs"));
  assert.ok(auditAt > 0, "the audit invocation must be in the workflow");
  let cap = null;
  for (let i = auditAt; i >= 0; i -= 1) {
    const match = lines[i].match(/^ {4}timeout-minutes: (\d+)$/);
    if (match) { cap = Number(match[1]); break; }
  }
  assert.ok(Number.isFinite(cap), "the job cap must be readable");

  // Measured on 48029539334: the audit step itself used 1520 s of the job, of
  // which 660 s was the XCTest ceiling. Everything else that has to happen —
  // the retry attempt, and ~90 s of publishing that runs even on failure — must
  // still fit.
  const everythingElse = (1520 - 660) / 60;
  const publishingAfter = 90 / 60;
  // The audit can take the isolated retry path, so count the ceiling twice.
  assert.ok(everythingElse + 2 * ceilingMinutes + publishingAfter <= cap,
    `${ceilingMinutes} min ceiling counted twice does not fit the ${cap} min job cap`);
});

test("the XCTest ceiling is above every ceiling measured to be insufficient", () => {
  // The check above is an upper bound only: it is satisfied by 8, 11 and 15
  // minutes alike, so by itself it silently permits shrinking the ceiling until
  // the test can never pass. Verified by mutation: setting 15 -> 8 minutes keeps
  // all three tests green.
  //
  // The lower bound is evidence, not taste. docs/90 records a ceiling of
  // 660000 ms (11 min) ending in BUILD INTERRUPTED while still preparing the
  // UI-test runner frameworks - the suite had not begun. docs/92 records 660000
  // ms interrupting the suite after testNativeScrollAndRail. A ceiling that has
  // measurably killed the run before completion twice cannot be the ceiling.
  const source = readFileSync(GESTURE, "utf8");
  const ceilingMinutes = Number(source.match(/const timeoutMs = (\d+) \* 60 \* 1000;/)?.[1]);
  assert.ok(Number.isFinite(ceilingMinutes), "the XCTest ceiling must be readable as whole minutes");
  const MEASURED_INSUFFICIENT_MINUTES = 11; // 660000 ms, docs/90 and docs/92
  assert.ok(ceilingMinutes > MEASURED_INSUFFICIENT_MINUTES,
    `a ${ceilingMinutes} min ceiling is not above the ${MEASURED_INSUFFICIENT_MINUTES} min ` +
    "ceiling that already killed the run twice before the suite finished");
});
test("host-side Git revision and CoreSimulator discovery commands are bounded", () => {
  const source = readFileSync(AUDIT, "utf8");
  assert.match(source, /execFileSync\("git",\s*\["rev-parse",\s*"HEAD"\],\s*\{[^}]*timeout:\s*10000/,
    "the git revision probe must stay bounded");

  // Device discovery moved into a helper so a cold-start timeout can be retried
  // once, but it must not escape the bound by moving: the 30 s deadline and the
  // 4 MB buffer are still required, and the audit must still use the helper.
  const discovery = readFileSync(DISCOVERY, "utf8");
  assert.match(discovery, /\["simctl",\s*"list",\s*"devices",\s*"available",\s*"-j"\]/,
    "the helper must run the bounded device list");
  // The number moved from 30 s to 120 s in 7f87de8: on run 48643009482 both 30 s
  // attempts expired and the step died after 66 s having discovered nothing,
  // while the same job gives `simctl bootstatus` 480 s. This assertion pins the
  // property that actually mattered - a finite, explicit bound that cannot drift
  // silently - rather than the value a cold runner outgrew.
  assert.match(discovery, /SIMCTL_LIST_TIMEOUT_MS\s*=\s*(\d+)/,
    "device discovery must declare its ceiling in one named place");
  const ceiling = Number(/SIMCTL_LIST_TIMEOUT_MS\s*=\s*(\d+)/.exec(discovery)[1]);
  assert.ok(ceiling > 0 && ceiling <= 300000,
    `device discovery must stay finite; found ${ceiling} ms`);
  assert.match(discovery, /timeout = SIMCTL_LIST_TIMEOUT_MS/,
    "the default must use that ceiling, not a second copy of the number");
  assert.match(discovery, /maxBuffer:\s*4\s*\*\s*1024\s*\*\s*1024/,
    "device discovery must keep its buffer ceiling");
  assert.match(source, /listDevicesWithRetry\(\{\s*run:\s*execFileSync\s*\}\)/,
    "the audit must discover devices through the bounded, retrying helper");
  // The unguarded inline form is what turned a cold start into a dead job.
  assert.doesNotMatch(source, /execFileSync\("xcrun",\s*\["simctl",\s*"list"/,
    "an unbounded or single-attempt inline discovery call must not come back");
});
