// How one route visit is bounded inside a pool of several.
//
// The earlier derivation was `pool / visits`, which reads like an invariant and
// is a pigeonhole: if every visit must be able to burn its whole budget and the
// sum must still fit the pool, the only uniform bound available is the matrix
// average. Any healthy visit slower than its own matrix's average is then cut.
// Measured on run 48217294843: the axe matrix finished all 30 visits in 344 s
// (~11 s each), and two healthy firefox visits of `/films/the-truman-show
// ?spoilers=full` - which pass on every other run - exceeded the 34 000 ms mean
// and were reported as budget failures.
//
// The two guarantees are different and are enforced by different mechanisms:
//
//   the POOL is owned by the watchdog (`AUDIT_BUDGET_MS`). It always fires,
//            always writes evidence, always exits non-zero. It does not depend on
//            any route behaving.
//   the ROUTE is `min(hang budget, time left in the pool)`. Clipping to what is
//            actually left makes the sum of per-visit bounds unable to exceed the
//            pool by construction: each visit consumes at most the pool it found
//            remaining, so the total cannot pass it, by induction. A healthy but
//            slow visit is never cut by an average.
//
// `hangBudgetMs` is a measurement, not a share: it answers "how long may one
// visit run before we call it a hang", and it is larger than any healthy visit
// the job is known to produce.

export const ROUTE_FLOOR_MS = 1000;

export function clipRouteBudget({ hangBudgetMs, poolMs, spentMs, floorMs = ROUTE_FLOOR_MS }) {
  const remaining = Math.max(0, poolMs - spentMs);
  if (remaining === 0) return 0;
  return Math.min(remaining, Math.max(floorMs, Math.min(hangBudgetMs, remaining)));
}
