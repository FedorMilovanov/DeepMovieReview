// A declared timeout must bound the process, not just the decision to ask it to
// stop. Reproduced in this sandbox on Node 22.22.3:
//   execFileSync("sh", ["-c", 'trap "" TERM; sleep 3'], { timeout: 200 })
//   -> ETIMEDOUT after 3008 ms
// and measured on CI 48205202712: one /execute/sync read declared 60 s, logged
// 0 expired reads, and ran 110499 ms.
import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { boundedExecFileSync, childDuration } from "../scripts/lib/bounded-child.mjs";

test("a child that ignores SIGTERM cannot outlive its declared timeout", () => {
  // The marker must not exist: the process has to die before it can write.
  const t0 = Date.now();
  let error;
  try {
    boundedExecFileSync(execFileSync, "sh", ["-c", 'trap "" TERM; sleep 5'], { timeout: 200, graceMs: 200 });
  } catch (thrown) { error = thrown; }
  const elapsed = Date.now() - t0;
  assert.ok(error, "a killed child must still fail");
  assert.ok(elapsed < 2000, `bounded child ran ${elapsed} ms past a 200 ms allowance`);
  assert.ok(["ETIMEDOUT", "SIGKILL"].includes(String(error.code ?? error.signal)),
    `expected a timeout or signal kill, got ${error.code} / ${error.signal}`);
});

test("the allowance itself is not changed, only the signal that enforces it", () => {
  const seen = [];
  const run = (_command, _args, options) => { seen.push(options); return "ok"; };
  assert.equal(boundedExecFileSync(run, "xcrun", ["simctl", "io"], { timeout: 45000 }), "ok");
  assert.equal(seen[0].killSignal, "SIGKILL", "SIGTERM can be trapped; SIGKILL cannot");
  assert.equal(seen[0].timeout, 47000, "45 s allowance plus a 2 s grace to terminate");
});

test("a fast child is unaffected — no added latency, no added failure", () => {
  const out = boundedExecFileSync(execFileSync, "sh", ["-c", "echo alive"], { timeout: 5000 });
  assert.equal(String(out).trim(), "alive");
});

test("the grace must be finite, so the bound cannot be defeated by the bound", () => {
  const run = () => "ok";
  assert.throws(() => boundedExecFileSync(run, "x", [], { timeout: undefined }), /finite positive timeout/);
  assert.throws(() => boundedExecFileSync(run, "x", [], { timeout: 10, graceMs: Infinity }), /finite non-negative grace/);
});

test("an overrun is reported as a number instead of inferred from a gap", () => {
  // The CI case: 60 s allowance, 110499 ms measured.
  assert.deepEqual(childDuration(60000, 110499, { graceMs: 2000 }),
    { timeoutMs: 60000, graceMs: 2000, elapsedMs: 110499, overrunMs: 48499 });
  // A prompt child reports zero overrun rather than a negative one.
  assert.equal(childDuration(60000, 1200).overrunMs, 0);
});
