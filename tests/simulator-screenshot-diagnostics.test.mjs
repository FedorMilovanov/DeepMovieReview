// A failed Simulator screenshot must say what state it was in.
//
// Measured on CI run 48193475661 (job 147928598012): the whole SafariDriver
// phase passed — no settle diagnostics in the annotation at all — and the job
// then died on
//   iOS Safari Simulator: Error: spawnSync xcrun ETIMEDOUT
//     at captureSimulatorScreenshot (simulator-screenshot.mjs:26)
// Both attempts had between them: whether a file was ever created, how many
// bytes it had, whether it carried a PNG header, and how long each attempt took.
// None of it reached the annotation, because line 52 rethrows the raw command
// error. docs/NATIVE-39FF63C-FAILURE-RECEIPT.md:40 explicitly says not to
// conflate this with the scene or readiness failures, which needs evidence to
// tell apart rather than a bare ETIMEDOUT.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { iosFailureLine } from "../scripts/lib/ios-failure-summary.mjs";
import { captureSimulatorScreenshot } from "../scripts/lib/simulator-screenshot.mjs";

const UDID = "01234567-89ab-cdef-0123-456789abcdef";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);
const timeout = () => Object.assign(new Error("simctl timed out"), { code: "ETIMEDOUT" });
const missing = () => Object.assign(new Error("capture not written"), { code: "ENOENT" });

test("a screenshot that never produced a file reports both attempts and no bytes", () => {
  const error = (() => {
    try {
      captureSimulatorScreenshot({ run: () => { throw timeout(); }, read: () => { throw missing(); }, udid: UDID, file: "c.png" });
      return null;
    } catch (thrown) { return thrown; }
  })();
  assert.ok(error, "a failed capture must still fail");
  // Existing contract preserved: the original command error is still the message
  // and still the cause, so nothing that matched on it silently changes.
  assert.match(error.message, /simctl timed out/);
  const state = error.captureDiagnostics;
  assert.ok(state, "the failure must carry capture state");
  assert.equal(state.attempts, 2, "both attempts must be recorded");
  assert.equal(state.producedFile, false, "no file was ever readable");
  assert.equal(state.bytes, 0);
  assert.equal(state.pngHeader, false);
  assert.equal(state.command, "simctl io screenshot");
  assert.deepEqual(state.perAttempt.map((a) => a.outcome), ["timeout, no file", "timeout, no file"]);
});

test("a screenshot that wrote a corrupt file says so, with its size", () => {
  const corrupt = Buffer.from("definitely not a png");
  const error = (() => {
    try { captureSimulatorScreenshot({ run: () => {}, read: () => corrupt, udid: UDID, file: "c.png" }); return null; }
    catch (thrown) { return thrown; }
  })();
  assert.ok(error);
  const state = error.captureDiagnostics;
  assert.equal(state.producedFile, true, "the file existed — that is the diagnosis");
  assert.equal(state.bytes, corrupt.length);
  assert.equal(state.pngHeader, false);
  assert.match(error.message, /must be a real PNG/);
});

test("a capture that recovered from a timeout keeps its recovery fact", () => {
  // Not a failure: the return value already carries it, and that must not be
  // lost by adding diagnostics to the failure path.
  let calls = 0;
  const ok = captureSimulatorScreenshot({
    run: () => { calls += 1; if (calls === 1) throw timeout(); },
    read: () => { if (calls === 1) throw missing(); return PNG; },
    udid: UDID, file: "c.png",
  });
  assert.equal(ok.recoveredFromTimeout, true);
  assert.equal(ok.attempts, 2);
  assert.deepEqual(ok.bytes, PNG);
});

test("a non-timeout command failure is not wrapped into capture diagnostics", () => {
  // A permission/argument failure is a different class: it must surface as itself
  // and must not be retried or dressed up as a transport stall.
  const error = (() => {
    try {
      captureSimulatorScreenshot({ run: () => { throw Object.assign(new Error("permission denied"), { code: "EPERM" }); }, read: () => PNG, udid: UDID, file: "c.png" });
      return null;
    } catch (thrown) { return thrown; }
  })();
  assert.ok(error);
  assert.match(error.message, /permission denied/);
  assert.equal(error.captureDiagnostics, undefined, "only transport stalls get capture state");
});

test("a timeout that outlived its own allowance is reported as an overrun", () => {
  // Two ETIMEDOUTs are not the same fact: one fired on time, the other ran past
  // the value it was given. CI 48205202712 had the second kind — 110499 ms for a
  // 60 s allowance — and the receipt could not say so.
  let clock = 0;
  const error = (() => {
    try {
      return captureSimulatorScreenshot({
        run: () => { clock += 61000; throw Object.assign(new Error("spawnSync xcrun ETIMEDOUT"), { code: "ETIMEDOUT" }); },
        read: () => { throw Object.assign(new Error("no file"), { code: "ENOENT" }); },
        udid: UDID, file: "screen.png", timeout: 45000, now: () => clock,
      });
    } catch (thrown) { return thrown; }
  })();
  assert.equal(error.message, "spawnSync xcrun ETIMEDOUT", "the original error text is unchanged");
  const attempts = error.captureDiagnostics.perAttempt;
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts.map((entry) => entry.overranAllowanceMs), [16000, 16000],
    "a 61 s attempt against a 45 s allowance overran by 16 s, and the receipt says so");
});

test("a prompt timeout reports no overrun, so the field stays meaningful", () => {
  // A timeout that fired when it should leaves nothing to explain.
  let clock = 0;
  const error = (() => {
    try {
      return captureSimulatorScreenshot({
        run: () => { clock += 45000; throw Object.assign(new Error("spawnSync xcrun ETIMEDOUT"), { code: "ETIMEDOUT" }); },
        read: () => { throw Object.assign(new Error("no file"), { code: "ENOENT" }); },
        udid: UDID, file: "screen.png", timeout: 45000, now: () => clock,
      });
    } catch (thrown) { return thrown; }
  })();
  assert.ok(error.captureDiagnostics, "the failure still carries its state");
  assert.deepEqual(error.captureDiagnostics.perAttempt.map((entry) => entry.overranAllowanceMs), [0, 0]);
});

test("the capture actually bounds the simctl process, not just its own patience", () => {
  // A fake `run` accepts any options, so every other test here would pass even if
  // the production call went back to an unbounded exec. Assert at the boundary:
  // the options the real call hands to execFileSync must make the deadline
  // enforced, or a simctl that ignores SIGTERM outlives the 45 s allowance.
  const seen = [];
  const capture = captureSimulatorScreenshot({
    run: (_command, _args, options) => { seen.push(options); },
    read: () => PNG,
    udid: UDID, file: "screen.png", timeout: 45000,
  });
  assert.equal(capture.attempts, 1);
  assert.equal(seen[0].killSignal, "SIGKILL", "SIGTERM can be trapped, and the bound must not be");
  assert.ok(seen[0].timeout > 45000 && seen[0].timeout <= 47000,
    `the 45 s allowance must be preserved, got ${seen[0].timeout}`);
});

test("a working capture reports how long each attempt took", () => {
  // 45 s is the allowance, but nothing recorded how close a healthy cold
  // Simulator comes to it — so the budget could be argued in either direction by
  // guesswork. The success path must hand the timings back for the report.
  let clock = 0;
  const capture = captureSimulatorScreenshot({
    run: () => { clock += 1200; },
    read: () => PNG,
    udid: UDID,
    file: "screen.png",
    timeout: 45000,
    now: () => clock,
  });
  assert.equal(capture.attempts, 1);
  assert.deepEqual(capture.elapsedMs, [1200], "one attempt, with its measured duration");
  // A recovered capture keeps BOTH attempts' timings, so the slow attempt that
  // failed is recorded rather than erased by the retry that replaced it.
  let calls = 0;
  const recovered = captureSimulatorScreenshot({
    run: () => {
      calls += 1;
      if (calls === 1) throw Object.assign(new Error("spawnSync xcrun ETIMEDOUT"), { code: "ETIMEDOUT" });
    },
    read: () => {
      if (calls === 1) throw Object.assign(new Error("no file"), { code: "ENOENT" });
      return PNG;
    },
    udid: UDID,
    file: "screen.png",
    timeout: 45000,
    now: () => clock,
  });
  assert.equal(recovered.attempts, 2);
  assert.equal(recovered.recoveredFromTimeout, true);
  assert.equal(recovered.elapsedMs.length, 2, "both attempts are timed, not just the one that worked");
});

test("the audit prints the capture state, and does not swallow the failure", () => {
  // The helper knowing is not enough: summary.json lives in an artifact that a
  // restricted sandbox cannot download, which is how the settle diagnostics were
  // lost twice. The state must reach the job log.
  const source = readFileSync(new URL("../scripts/ios-safari-audit.mjs", import.meta.url), "utf8");
  assert.match(source, /catch \(error\) \{[\s\S]{0,400}captureDiagnostics/);
  assert.match(source, /console\.error\(workflowError\(`iOS Simulator screenshot diagnostics/);
  assert.match(source, /failedScreenshotTransport/, "the state must also land in the report");
  // And it must still fail: printing diagnostics is not a recovery.
  const block = source.slice(source.indexOf("let capture;"), source.indexOf("report.nativeScreenshotTransport = {"));
  assert.match(block, /throw error;/, "a failed capture is still a failed capture");
});

test("the fatal line names the phase, the route and both attempts", () => {
  // An annotation carries this line and nothing else. On 48193475661 it read
  // only `spawnSync xcrun ETIMEDOUT`, so four possible routes were
  // indistinguishable and it was impossible to tell a stalled framebuffer from a
  // wrong device from a corrupt write.
  const error = Object.assign(new Error("spawnSync xcrun ETIMEDOUT"), { code: "ETIMEDOUT" });
  const line = iosFailureLine({
    phase: "native iOS route /films/the-truman-show/making",
    transport: {
      route: "native iOS route /films/the-truman-show/making",
      perAttempt: [
        { attempt: 1, outcome: "timeout, no file", commandError: "ETIMEDOUT", bytes: 0, pngHeader: false, elapsedMs: 45003 },
        { attempt: 2, outcome: "timeout, no file", commandError: "ETIMEDOUT", bytes: 0, pngHeader: false, elapsedMs: 45002 },
      ],
    },
    error,
  });
  assert.match(line, /^iOS Safari Simulator \(phase: native iOS route \/films\/the-truman-show\/making\)/);
  assert.match(line, /screenshot transport: route native iOS route \/films\/the-truman-show\/making/);
  assert.match(line, /attempt 1: timeout, no file\/ETIMEDOUT\/0B\/png=false\/45003ms/);
  assert.match(line, /attempt 2: timeout, no file\/ETIMEDOUT\/0B\/png=false\/45002ms/);
  // The original error text and its stack survive verbatim, so existing readers
  // still match `iOS Safari Simulator: Error: spawnSync xcrun ETIMEDOUT`.
  assert.match(line, /: Error: spawnSync xcrun ETIMEDOUT\n/, line);
  assert.match(line, /\n {4}at .*\.test\.mjs:\d+:\d+\)/, "the stack is still there");
});

test("a phase with no transport state still gets a phase, never \"undefined\"", () => {
  // The settle failure path has no screenshot transport at all. It must still be
  // obvious which phase stopped the run.
  const line = iosFailureLine({
    phase: "native iOS route /",
    transport: undefined,
    error: new Error("Native target did not settle or remained occluded (observations=3)"),
  });
  assert.match(line, /^iOS Safari Simulator \(phase: native iOS route \/\):/);
  assert.equal(line.includes("screenshot transport"), false, "no invented transport state");
  assert.equal(line.includes("undefined"), false, line);
  assert.match(line, /did not settle or remained occluded \(observations=3\)/);
});
