/** Ordering for interrupted-audit diagnostics (R46 / D54).
 *
 * GitHub keeps only the first few annotations of a step. On run 46816040951 the
 * app-shell step failed in `mobile-path-audit` on **webkit**, yet all ten
 * published diagnostics were chromium/firefox: the fixed reading-first order
 * spent the whole quota on healthy engines and the failing engine's own log was
 * never published. The engine had to be inferred instead of read.
 *
 * These helpers keep every diagnostic (nothing is dropped from the collection)
 * and only change the order: the surface that actually failed is published
 * first, newest first, followed by the healthy ones in their original priority.
 * An inventory annotation names every available file so a reviewer can see what
 * the annotation budget cut.
 */

/** Observed on run 46816040951: exactly ten diagnostic annotations survived. */
export const ANNOTATION_BUDGET = 10;

/** A diagnostic is "failing" when its own bytes say so — never by file name. */
export function diagnosticFailed(path, body) {
  if (path.endsWith(".json")) {
    try {
      const report = JSON.parse(body);
      if (Array.isArray(report?.failures) && report.failures.length > 0) return true;
      // An interrupted run leaves completed:false behind; a finished one sets true.
      if (report?.completed === false) return true;
      return false;
    } catch {
      // Incomplete JSON is itself evidence of an interrupted audit.
      return true;
    }
  }
  // reader-regression and mobile-path-audit wrap `FAIL <name>` in a workflow
  // command on CI; reading-quality-audit prints it plain. Both must be caught.
  if (/(?:^|\n)(?:::error[^\n]*?::)?FAIL\b/.test(body)) return true;
  return body.includes("::error");
}

/** Failing surfaces first (most recently written first), then the healthy ones
 * in the caller's original priority order. Stable, and never discards an entry. */
export function orderDiagnostics(entries) {
  const failing = entries.filter((entry) => entry.failed);
  const healthy = entries.filter((entry) => !entry.failed);
  failing.sort((a, b) => (b.mtimeMs ?? 0) - (a.mtimeMs ?? 0) || a.priority - b.priority);
  return [...failing, ...healthy];
}

/** One bounded annotation naming every available diagnostic and its state. */
export function diagnosticInventory(entries) {
  const failing = entries.filter((entry) => entry.failed);
  const lines = [
    `Interrupted audit inventory: ${entries.length} diagnostic(s) available, ${failing.length} failing.`,
    `GitHub keeps the first ${ANNOTATION_BUDGET} annotations of a step; failing surfaces are published first.`,
    ...entries.map((entry) => `${entry.failed ? "FAILING" : "ok"} ${entry.path}`),
  ];
  return lines.join("\n");
}
