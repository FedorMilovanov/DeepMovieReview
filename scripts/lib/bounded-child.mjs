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
// This is not offered as the explanation for the settle failure it was found
// alongside. CI 48205202712 declared 60 s for one /execute/sync read and reported
// it aborted at 134028 ms, 110499 ms after the previous sample completed — but
// `AbortSignal.timeout` does bound connect, headers and body (tested locally), so
// that reading is an unexplained stall in one run and not "the signal was
// ignored". See docs/117 for what is measured and what is still open. The defect
// here is the separate one reproduced above: a child that outlives its deadline.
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
