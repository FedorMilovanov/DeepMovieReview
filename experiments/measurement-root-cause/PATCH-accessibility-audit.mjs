// APPLY TO: scripts/accessibility-audit.mjs (repo #160, head 028b84a1e)
// REVIEW ONLY — not pushed into anyone's ref. Mirrors the shape the existing
// source already uses, so it drops in without touching the call sites.
//
// Replaces the current implementation, which is:
//     return Promise.race([work(), expiry]).finally(() => clearTimeout(timer));
// with the source's own comment: "The work keeps running and is abandoned."
//
// Why (measured, not argued — experiments/measurement-root-cause/):
//   verify-budget-fix.mjs, both shapes run back to back:
//     current : work still running at return = yes | cancelled = no
//               | evidence overwritten afterwards = yes | flagged = no
//     fixed   : work still running at return = no  | cancelled = yes
//               | evidence overwritten afterwards = no  | flagged = yes
//   guard-reachability.mjs: a 120-min audit watchdog against a 30-min job cap
//     cannot fire on either head, so the route budget is the only guard that
//     exists — and without cancellation it cannot distinguish a hang from a
//     slow-but-healthy run (180 s / 5 scans = 36 s against a ~80 s healthy tail).
//
// The two behaviours below are deliberate and must not be "simplified" later:
//
//  1. The abort signal is aborted BEFORE the rejection is created. A caller's
//     `finally { await context.close(); }` then runs with the route's work
//     already asked to stop, instead of racing work that is still writing.
//  2. The rejection carries `budgetExceeded` and `elapsedMs`. Without that
//     marker a budget failure is indistinguishable from a WCAG failure in
//     summary.json, and the next investigator has to guess again.
//
// Backwards compatible: `work` is called with a signal, which the existing
// zero-argument call site ignores. Nothing that used to pass can now fail,
// because an aborted route was already recorded as a failure.

/** Reject if `work` outlives its budget, and stop it first. */
function withRouteBudget(label, work, budgetMs) {
  const controller = new AbortController();
  const startedAt = Date.now();
  let timer;
  const expiry = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const elapsedMs = Date.now() - startedAt;
      // 1. Ask the work to stop before anyone reacts to the failure.
      controller.abort(new Error(`${label}: aborted after ${elapsedMs} ms`));
      const error = new Error(`${label}: route exceeded its ${budgetMs} ms budget`);
      // 2. Make a budget failure identifiable in the report.
      error.budgetExceeded = true;
      error.elapsedMs = elapsedMs;
      reject(error);
    }, budgetMs);
  });
  return Promise.race([Promise.resolve().then(() => work(controller.signal)), expiry])
    .finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------------------
// ALSO REQUIRED, separately, or the route budget stays a number nobody derives:
//
//  - AUDIT_BUDGET_MS must be derived from the job cap, not fixed at 120 min:
//        const AUDIT_BUDGET_MS = Number(process.env.A11Y_BUDGET_MS ?? 24 * 60 * 1000);
//    with a build-time assertion that it is strictly below the job's
//    timeout-minutes, so a future edit cannot silently make the watchdog
//    unreachable again. 24 min < 30 min cap, leaving room for the always()
//    publish step the watchdog exists to protect.
//
//  - CONTEXT_BUDGET_MS is dead code: it is asserted straight after a
//    page.goto bounded at NAVIGATION_TIMEOUT_MS (15 s), so a 150 s bound can
//    never be crossed. Either enforce it around the whole route body or delete
//    it; leaving it in place advertises protection that does not exist.
//
//  - The route budget should be computed from the scans the route actually
//    runs (5 at 1440, 6 at 390 on the heavy route) at a pace measured from
//    published runs, not typed in. Any number typed in will be re-tuned, which
//    is how this became 20 000 -> 180 000 -> 600 000 with no cancellation.
// ---------------------------------------------------------------------------

export { withRouteBudget };
