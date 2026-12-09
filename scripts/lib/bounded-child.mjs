// A declared timeout is not an upper bound unless the killed process actually
// dies.
//
// Node's own timeout support sends one SIGTERM and then waits for the child to
// exit, so a process that ignores or outlives SIGTERM runs past the value it was
// given. Reproduced in this sandbox (Node 22.22.3, Linux):
//
//   execFileSync("sh", ["-c", 'trap "" TERM; sleep 3'], { timeout: 200 })
//   -> { errorCode: "ETIMEDOUT", wallClockMs: 3008 }
//
// 200 ms was declared and 3008 ms elapsed, and the error still arrived as
// ETIMEDOUT — indistinguishable from a prompt timeout. The same holds on macOS,
// where xcrun simctl is killed.
//
// Measured on CI 48205202712 (job 147968685879): the settle loop declared 60 s
// for one /execute/sync read, logged 0 expired reads, and then reported the
// following read as aborted at 134028 ms after the previous sample had completed
// at 23529 ms — 110499 ms for one read, 1.84x its allowance. The budget
// (3 x 60 s) was still 46 s from expiring, so nothing else in the loop could have
// ended it. Either the transport outlived the abort signal or the clock is not
// what the receipt assumes; both need a hard bound rather than a polite one.
//
// This bounds the CHILD, not the allowance: timeout stays exactly as it was, a
// well-behaved process never sees the difference, and a process that ignores
// SIGTERM no longer outlives its own deadline. It is not a retry.
const DEFAULT_GRACE_MS = 2000;

export function boundedExecFileSync(run, command, args, { timeout, graceMs = DEFAULT_GRACE_MS, ...options } = {}) {
  if (!Number.isFinite(timeout) || timeout <= 0) throw new Error("a bounded child needs a finite positive timeout");
  if (!Number.isFinite(graceMs) || graceMs < 0) throw new Error("a bounded child needs a finite non-negative grace");
  return run(command, args, {
    // SIGKILL cannot be trapped, so the deadline now applies to the process and
    // not only to the decision to ask it to stop. The grace lets a graceful
    // SIGTERM path finish first, which is what a healthy simctl takes.
    killSignal: "SIGKILL",
    timeout: timeout + graceMs,
    ...options,
  });
}

// Report the difference between the declared allowance and the time actually
// spent, so an overrun is visible in the receipt instead of inferred from a gap
// between two unrelated timestamps.
export function childDuration(timeout, elapsedMs, { graceMs = DEFAULT_GRACE_MS } = {}) {
  const overrunMs = Math.max(0, Math.round(elapsedMs) - (timeout + graceMs));
  return { timeoutMs: timeout, graceMs, elapsedMs: Math.round(elapsedMs), overrunMs };
}
