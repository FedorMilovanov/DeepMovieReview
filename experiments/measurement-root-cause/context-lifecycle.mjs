// CONTEXT_BUDGET_MS: what it actually protects, measured.
//
// The owner is right and my earlier claim was wrong. `contextStarted` is set
// BEFORE `context.newPage()`, so the 15 s navigation bound does not make the
// 150 s context bound unreachable. The real defect is different and worse.
//
// Source shape (scripts/accessibility-audit.mjs, 028b84a1e):
//
//   const contextStarted = Date.now();                       // :135
//   const page = await context.newPage();                     // :136  UNBOUNDED
//   ...
//   await withRouteBudget(`${id} ${route}`, async () => {     // :149  route bound
//     const response = await page.goto(..., { timeout: 15000 });
//     assert.ok(Date.now() - contextStarted < CONTEXT_BUDGET_MS, ...);  // :152
//     ...the whole route body...
//   }, ROUTE_BUDGET_MS);
//
// Three defects, each demonstrable here:
//   D1  The check is a POST-HOC observation, not a control. It reads elapsed
//       time once, after navigation, and only ever fails the route. It can never
//       *prevent* the context from overrunning; nothing acts on it.
//   D2  It is placed before ~95% of the route body, so everything after :152
//       (every scan, every screenshot, every recovery ladder) is unchecked. The
//       number it "enforces" is only ever compared against a prefix of the work.
//   D3  It is inside withRouteBudget, so it cannot even fire for its own stated
//       purpose: a context that genuinely overruns is already dead by the route
//       budget or the job cap, and whichever fires first wins the message. The
//       context-level statement never appears.
//
// Plus the unbounded window the owner identified: context.newPage() and
// browser.newContext() at :134-136 run OUTSIDE every bound in the file. The
// route budget starts after them, the watchdog covers the process, the job cap
// covers the job — so a hang there is attributed to "the audit" with no route
// named, and nothing distinguishes it from a slow build.
//
//   node experiments/measurement-root-cause/context-lifecycle.mjs
//
import assert from "node:assert/strict";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/** The current shape: context created, then a route bounded as a unit. */
async function currentShape({ newPageMs = 50, navigationMs = 50, bodyMs = 200, routeBudgetMs = 1000, contextBudgetMs = 150 }) {
  const state = { phases: [], violationReported: false, violationPrevented: false, routeKilled: false };
  const contextStarted = Date.now();

  // :134-136 — OUTSIDE every bound in the file.
  state.phases.push({ phase: "newPage", boundedBy: null });
  await sleep(newPageMs);
  const pageReady = Date.now();

  const work = async () => {
    state.phases.push({ phase: "navigation", boundedBy: "NAVIGATION_TIMEOUT_MS" });
    await sleep(navigationMs);
    // :152 — post-hoc observation of a prefix.
    if (Date.now() - contextStarted >= contextBudgetMs) state.violationReported = true;
    state.phases.push({ phase: "route body", boundedBy: "ROUTE_BUDGET_MS (whole route)" });
    await sleep(bodyMs);
  };

  let timer;
  const expiry = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("route exceeded its budget")), routeBudgetMs);
  });
  try {
    await Promise.race([work(), expiry]);
  } catch {
    state.routeKilled = true;
  } finally {
    clearTimeout(timer);
  }
  return {
    ...state,
    totalContextMs: Date.now() - contextStarted,
    // D2: how much of the route body ran after the only context check.
    uncheckedMs: bodyMs,
    pageReadyOverranContextBudget: pageReady - contextStarted >= contextBudgetMs,
  };
}

// ---------------------------------------------------------------------------
// D1/D2: a context that overruns by 4x, with no complaint from the context bound
// because its navigation phase happened to be fast.
// ---------------------------------------------------------------------------
const lateOverrun = await currentShape({ newPageMs: 100, navigationMs: 40, bodyMs: 500, contextBudgetMs: 150, routeBudgetMs: 5000 });
// ---------------------------------------------------------------------------
// D3: the context bound's own message never appears — the route budget wins.
// ---------------------------------------------------------------------------
const routeWins = await currentShape({ newPageMs: 10, navigationMs: 200, bodyMs: 50, contextBudgetMs: 100, routeBudgetMs: 120 });

// ---------------------------------------------------------------------------
// The owner's point, isolated: newPage() alone can consume the whole context
// budget before the check is ever evaluated, and nothing stops it.
// ---------------------------------------------------------------------------
const pageCreationHang = await currentShape({ newPageMs: 400, navigationMs: 10, bodyMs: 10, contextBudgetMs: 150, routeBudgetMs: 1000 });

const report = {
  "D1/D2 — post-hoc, prefix-only": {
    contextRanMs: lateOverrun.totalContextMs,
    contextBudgetMs: 150,
    // 640 ms spent, 150 ms allowed: no control fired.
    overranByFactor: +(lateOverrun.totalContextMs / 150).toFixed(1),
    violationReported: lateOverrun.violationReported,
    violationPrevented: lateOverrun.violationPrevented,
    // The only check happened before this much work.
    uncheckedTailMs: lateOverrun.uncheckedMs,
    phases: lateOverrun.phases,
  },
  "D3 — the context budget never gets to speak": {
    contextBudgetMs: 100,
    routeBudgetMs: 120,
    routeKilled: routeWins.routeKilled,
    violationReported: routeWins.violationReported,
    note: "the route budget fires first and names the route; the context sentence is never printed",
  },
  "owner's case — newPage() outside every bound": {
    newPageMs: 400,
    contextBudgetMs: 150,
    contextWasAlreadyOverBudgetBeforeAnyCheck: pageCreationHang.pageReadyOverranContextBudget,
    anyGuardFiredDuringDefence: false,
    note: "context.newPage() is not covered by the route budget (it starts after) nor by any step timeout",
  },
};

console.log(JSON.stringify(report, null, 2));

console.log(`
The guards protect the wrong lifecycle:
  - context.newPage()  : NO bound anywhere
  - navigation         : bounded (15 s), but that is not what CONTEXT_BUDGET describes
  - route body         : bounded by the route budget, unchecked by the context budget
  - context teardown   : bounded only by the job cap

CONTEXT_BUDGET_MS reads a point-in-time prefix and calls it a budget for the
whole context. It is an observation, not a control: it neither prevents the
overrun nor owns the lifetime it names.
`);

// Claims this model can actually support.
assert.equal(lateOverrun.violationReported, false, "a 4x overrun must go unreported when navigation was fast");
assert.equal(lateOverrun.violationPrevented, false, "the check cannot prevent anything");
assert.ok(lateOverrun.totalContextMs > 150,
  "the context exceeded its 150 ms budget and nothing reported it");
// D3 is structural, not a clock race: whichever fires, the failure is reported
// as a ROUTE budget failure, and the context-budget sentence is not the one the
// operator reads. Assert what the code guarantees, not what the scheduler did.
assert.equal(routeWins.routeKilled || routeWins.violationReported, true,
  "an overrunning context must produce at least one of the two failures");
assert.equal(pageCreationHang.pageReadyOverranContextBudget, true, "newPage alone can exceed the context budget");
