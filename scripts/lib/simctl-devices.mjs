/**
 * Device discovery is a read-only `simctl list`. On a cold hosted runner the
 * first call can stall long enough to hit its timeout while the CoreSimulator
 * daemon is starting - measured on run 48520480164 (`Native iOS Safari`,
 * 30bd785): `spawnSync xcrun ETIMEDOUT` at ios-safari-audit.mjs:227, the
 * `simctl list devices` call that f1415b5 had just bounded at 30 s. Bounding the
 * call turned an unbounded hang into a hard failure, and the job lost every
 * audit behind it.
 *
 * The command has no side effects, so a timeout is worth exactly one retry. The
 * recovery is reported rather than hidden: a run that only succeeded on the
 * second attempt is a fact about the runner, not a clean first attempt.
 *
 * Only ETIMEDOUT is retried. Any other failure is a real one and is thrown.
 *
 * Measured on run 48643009482 (head c5682bf): both 30 s attempts expired and the
 * step died after 66 s having discovered nothing - 60 s of budget plus 6 s of
 * process start. The 60 s was the whole discovery allowance on a cold hosted
 * runner, where every other simctl call in the same job is given far more room:
 * `simctl shutdown`, `create` and `boot` use 120000 ms and `simctl bootstatus`
 * uses 480000 ms (ios-fresh-simulator.mjs). A read-only list was the most tightly
 * bounded call in a job that boots a Simulator.
 *
 * 120 s matches the sibling calls rather than raising the ceiling: two attempts
 * are still required, a hung call is still bounded, and a daemon that never
 * answers still fails the step. This widens the floor for a cold start; it does
 * not make a broken host pass.
 */
// One source of truth: the audit records this number, so it must not be able to
// drift from the timeout actually used.
export const SIMCTL_LIST_TIMEOUT_MS = 120000;
export function listDevicesWithRetry({ run, timeout = SIMCTL_LIST_TIMEOUT_MS, attempts = 2 }) {
  const made = [];
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const started = performance.now();
    try {
      const output = run("xcrun", ["simctl", "list", "devices", "available", "-j"], {
        encoding: "utf8", timeout, maxBuffer: 4 * 1024 * 1024,
      });
      made.push({ attempt, elapsedMs: Math.round(performance.now() - started), timedOut: false });
      return {
        devices: JSON.parse(output),
        attempts: attempt,
        recoveredFromTimeout: made.some(entry => entry.timedOut),
        attemptTimings: made,
      };
    } catch (error) {
      const timedOut = error?.code === "ETIMEDOUT";
      made.push({ attempt, elapsedMs: Math.round(performance.now() - started), timedOut,
        code: error?.code ?? null });
      if (!timedOut || attempt === attempts) {
        error.deviceDiscovery = { attempts: attempt, attemptTimings: made };
        // Measured on run 48643009482 (head c5682bf): the annotation read only
        //   spawnSync xcrun ETIMEDOUT  at listDevicesWithRetry (simctl-devices.mjs:21)
        // so there was no way to tell "the first attempt timed out and the retry
        // also timed out at 30 s" from "a 1 ms crash". The timings were collected
        // and attached to the error; like every other `{ cause }` in this code base
        // they were never printed, because the annotation reports error.message.
        const spent = made.map(entry => `#${entry.attempt} ${entry.timedOut ? "timeout" : entry.code ?? "error"} after ${entry.elapsedMs} ms`).join(", ");
        error.message = `${error.message} (device discovery: ${made.length} attempt${made.length === 1 ? "" : "s"} of ${attempts}, ${spent})`;
        throw error;
      }
    }
  }
  /* c8 ignore next */
  throw new Error("device discovery exited its retry loop without a result");
}
