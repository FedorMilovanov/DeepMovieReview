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
 */
export function listDevicesWithRetry({ run, timeout = 30000, attempts = 2 }) {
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
        throw error;
      }
    }
  }
  /* c8 ignore next */
  throw new Error("device discovery exited its retry loop without a result");
}
