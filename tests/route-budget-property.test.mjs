// The property that the failed derivation did not have.
//
// Run 48217294843: the axe matrix finished all 30 visits in 344 s (~11 s each),
// yet two healthy firefox visits of `/films/the-truman-show?spoilers=full`
// exceeded the 34 000 ms bound and were reported as budget failures. The bound
// was `AUDIT_BUDGET_MS / ROUTE_VISITS` - the matrix average - because the old
// assertion demanded that the sum of ceilings fit the pool. Those two
// requirements are not compatible: with a tail, the only uniform ceiling whose
// sum fits the pool is the average, and the average is below the tail.
//
// So the property is stated on the mechanism instead, and asserted by running
// it rather than by matching text:
//
//   1. clipping each visit to the pool it finds remaining cannot overrun the
//      pool, whatever the hang budget is;
//   2. a healthy visit slower than the matrix average is NOT cut, as long as the
//      pool still has room (this is exactly what the average-based rule broke);
//   3. the negative control: replaying the same visit lengths against the old
//      average rule does cut the slow healthy visit, so the test would catch a
//      regression to it.
import test from "node:test";
import assert from "node:assert/strict";
import { clipRouteBudget } from "../scripts/lib/route-budget.mjs";

// Measured shape of the axe job (run 48217294843): 30 visits in 344 s, i.e. a
// ~11 s average and a tail above the old 34 s ceiling. Visit 13 and 21 are the
// two firefox `?spoilers=full` visits that were wrongly failed.
const VISITS = 30;
const POOL_MS = 17 * 60000;
const visitMs = Array.from({ length: VISITS }, (_, i) => ([13, 21].includes(i) ? 40000 : 10000));

test("clipping to the remaining pool cannot overrun the pool", () => {
  for (const hangBudget of [60000, 180000, 600000, 5 * 60000 * 30]) {
    let spent = 0;
    for (const cost of visitMs) {
      const bound = clipRouteBudget({ hangBudgetMs: hangBudget, poolMs: POOL_MS, spentMs: spent });
      // A visit consumes at most its bound; the bound is clipped to the pool.
      if (bound === 0) break;
      assert.ok(bound > 0, "a non-exhausted pool must produce a positive bound");
      assert.ok(spent + bound <= POOL_MS,
        `hang budget ${hangBudget} would let visit at ${spent} ms pass the pool`);
      spent += Math.min(cost, bound);
    }
    assert.ok(spent <= POOL_MS, `total ${spent} ms overran the ${POOL_MS} ms pool`);
  }
});

test("a healthy visit slower than the matrix average is not cut", () => {
  // The old rule: the only ceiling whose sum fits the pool.
  const oldRuleMs = Math.floor(POOL_MS / VISITS);
  assert.equal(oldRuleMs, 34000);
  assert.ok(visitMs[13] > oldRuleMs, "the healthy tail is above the average - the trap is real");

  let spent = 0;
  const cut = [];
  for (const [index, cost] of visitMs.entries()) {
    const bound = clipRouteBudget({ hangBudgetMs: 180000, poolMs: POOL_MS, spentMs: spent });
    if (cost > bound) cut.push(index);
    spent += Math.min(cost, bound);
  }
  assert.deepEqual(cut, [], "no healthy visit may be cut while the pool has room");
  // And with the old average rule the same replay does cut them, so this test
  // is not vacuous.
  const oldCut = visitMs.flatMap((cost, i) => (cost > oldRuleMs ? [i] : []));
  assert.deepEqual(oldCut, [13, 21], "the negative control must reproduce the 48217294843 failure");
});

test("sub-second and exhausted pool remainder never exceed the floor", () => {
  assert.equal(clipRouteBudget({ hangBudgetMs: 180000, poolMs: 1000, spentMs: 500 }), 500);
  assert.equal(clipRouteBudget({ hangBudgetMs: 180000, poolMs: 1000, spentMs: 1000 }), 0);
  assert.equal(clipRouteBudget({ hangBudgetMs: 180000, poolMs: 1000, spentMs: 1500 }), 0);
});

test("a real hang is still cut inside the pool, and the pool still ends it", () => {
  // One visit that never returns must be stopped by the hang budget...
  const bound = clipRouteBudget({ hangBudgetMs: 180000, poolMs: POOL_MS, spentMs: 0 });
  assert.equal(bound, 180000, "the hang budget names a hang in three minutes on the axe job");
  // ...and a matrix that never finishes must still be stopped by the pool, with
  // the last visit's bound shrinking as the pool drains instead of overrunning it.
  const late = clipRouteBudget({ hangBudgetMs: 600000, poolMs: POOL_MS, spentMs: POOL_MS - 5000 });
  assert.ok(late <= 5000, "the last visit gets only what is left");
  assert.ok(late > 0, "and it still gets a usable bound rather than zero");
});
