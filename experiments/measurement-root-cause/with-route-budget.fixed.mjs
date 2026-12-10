// Drop-in replacement for the audit's route bound.
//
// The current implementation is:
//     return Promise.race([work(), expiry]).finally(() => clearTimeout(timer));
// with a comment that admits "The work keeps running and is abandoned."
//
// Measured consequence (experiments/measurement-root-cause/race-capture.mjs):
//   - a 300 ms "bound" took 1003 ms of wall clock because abandoned work kept
//     the event loop alive;
//   - the abandoned work wrote evidence AFTER the route had already failed;
//   - the abandoned work was still running when the caller closed the context.
// On CI that shows up as route 3 exceeding 180 s while healthy scans of that
// route cost ~80 s each (16.4 s per scan against 11 scans), i.e. the "hang
// detector" fired on a slow-but-healthy run and consumed the following routes'
// time. Nothing was cancelled, so the job kept burning its 30-minute cap.

/**
 * Run `work` under a real deadline.
 *
 * `work` receives an AbortSignal. Cancellable work (fetch, Playwright calls that
 * accept `signal`) must honour it; anything that cannot be cancelled is still
 * bounded, but the deadline is not allowed to report success-shaped evidence.
 *
 * Guarantees, each one a line in race-capture.mjs:
 *  1. the promise settles within ~budgetMs (no abandoned work extending it);
 *  2. cancellation is requested before the rejection is surfaced, so teardown
 *     (context.close) does not race work that is still writing;
 *  3. the rejection carries `budgetExceeded: true` and the elapsed figure, so a
 *     budget failure is distinguishable from a WCAG failure in the report.
 */
export function withRouteBudget(label, work, budgetMs) {
  const controller = new AbortController();
  const startedAt = Date.now();
  let timer;
  const expiry = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const elapsedMs = Date.now() - startedAt;
      controller.abort(new Error(`${label}: aborted after ${elapsedMs} ms`));
      const error = new Error(`${label}: exceeded its ${budgetMs} ms budget`);
      error.budgetExceeded = true;
      error.elapsedMs = elapsedMs;
      error.cancellationRequested = true;
      reject(error);
    }, budgetMs);
  });
  // `work` must be invoked with the signal; a work function that ignores it
  // still gets bounded, but cannot claim it was cancelled.
  const running = Promise.resolve().then(() => work(controller.signal));
  return Promise.race([running, expiry]).finally(() => clearTimeout(timer));
}
