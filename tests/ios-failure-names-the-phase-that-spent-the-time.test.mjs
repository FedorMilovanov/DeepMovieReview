import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Measured on run 48794858010 (head 6c7f3b7), job Native iOS Safari:
//
//   step "Native iOS Safari on installed iPhone Simulator": 1692 s
//   xcodebuild test ceiling:                                 900 s
//
// 792 s were spent outside the test, and nothing recorded by what. The report
// carried a `phase` string - the last phase reached - so a failure could say
// "loading a route" while the real cost sat in a boot or a Safari launch.
// A number that large should be attributable.

const AUDIT = readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8");

function helpers() {
  const start = AUDIT.indexOf("const phaseTimings = []");
  assert.ok(start > 0, "the phase recorder must exist");
  const end = AUDIT.indexOf("function phaseSummary", start);
  const close = AUDIT.indexOf("\n}", end) + 2;
  return AUDIT.slice(start, close);
}

// Evaluate the real recorder with a controllable clock.
function recorder() {
  const source = helpers();
  const report = {};
  let clock = 0;
  const factory = new Function("performance", "report", `${source}\nreturn { markPhase, phaseSummary };`);
  const api = factory({ now: () => clock }, report);
  return { ...api, report, advance: ms => { clock += ms; } };
}

test("each phase records how long it took", () => {
  const r = recorder();
  r.markPhase("device discovery");
  r.advance(120000);
  r.markPhase("booting Simulator");
  const phases = r.report.phaseTimings;
  // `start` is the implicit phase before the first mark, so the first call
  // closes it and the second closes "device discovery": two entries.
  assert.equal(phases.length, 2, "markPhase closes the phase it is leaving, one entry per mark");
  assert.deepEqual(phases.map(p => p.phase), ["start", "device discovery"]);
  // phases[0] is the implicit "start" phase, which lasted 0 ms because the
  // clock only advanced after the first mark. The 120 s belongs to the phase
  // that was then closed.
  assert.equal(phases[0].elapsedMs, 0, "start had not begun when the first mark was made");
  assert.equal(phases[1].elapsedMs, 120000, "the elapsed time belongs to the phase being left");
});

test("the summary names the longest phase, which is the point", () => {
  const r = recorder();
  r.markPhase("device discovery");
  r.advance(120000);
  r.markPhase("booting Simulator");
  r.advance(480000);
  r.markPhase("XCUITest");
  r.advance(900000);
  const summary = r.phaseSummary();
  assert.match(summary, /longest: XCUITest at 900s/,
    "the phase to investigate must be named, not left to arithmetic");
  assert.match(summary, /total 1500s/, "and the total must be stated");
});

test("the summary includes the phase still running", () => {
  const r = recorder();
  r.markPhase("native iOS route /films");
  r.advance(45000);
  const summary = r.phaseSummary();
  assert.match(summary, /native iOS route \/films 45s/,
    "a failure inside a phase must report that phase's elapsed time, not skip it");
});

test("every phase assignment goes through the recorder", () => {
  // A bare `report.phase = "..."` would set the label and lose the timing again.
  const bare = [...AUDIT.matchAll(/(?<![\w.])report\.phase\s*=/g)];
  const allowed = [...AUDIT.matchAll(/report\.phase = name;/g)];
  assert.equal(bare.length, allowed.length,
    `a bare report.phase assignment bypasses the recorder: ${bare.length} assignments, ${allowed.length} inside markPhase`);
});

test("the failure path prints the phase summary", () => {
  // Eight top-indented catch clauses exist and the last one in the file is a
  // helper's, not the audit's. Anchor on the statement the failure path must
  // contain rather than guessing a position.
  const anchor = AUDIT.indexOf("report.phaseTimings = [...phaseTimings");
  assert.ok(anchor > 0, "the failure path must record the final phase");
  const catchBlock = AUDIT.slice(anchor);
  assert.match(catchBlock.slice(0, 900), /phaseSummary\(\)/,
    "the summary must be emitted where the failure is read, not only stored");
  assert.match(catchBlock.slice(0, 900), /workflowError\(/,
    "and through the annotation channel, which is the one that survives the run");
});

test("the summary survives a failure before any phase was marked", () => {
  const r = recorder();
  r.advance(1500);
  const summary = r.phaseSummary();
  assert.match(summary, /start \d+s/, "even a failure during startup must report something usable");
  assert.match(summary, /total \d+s/, "with a total, so the number is comparable");
});
