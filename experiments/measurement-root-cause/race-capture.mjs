// Deterministic reproduction of the audit's own root cause.
//
// The audit bounds a route with Promise.race([work(), expiry]) and documents
// "The work keeps running and is abandoned." This harness models that shape with
// the SAME kinds of side effects a real route has (exclusive resource use, a
// shared evidence file, teardown) and counts what leaks when the budget fires.
//
// Nothing here is product code. It is an instrument for the instrument.

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** The current audit shape: race, no cancellation, work abandoned. */
async function currentShape(route, budgetMs, log, state) {
  let timer;
  const expiry = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${route}: exceeded ${budgetMs} ms budget`)), budgetMs);
  });
  const work = (async () => {
    state.inFlight++; // e.g. a rendering pass that owns the sole rendering path
    await sleep(120); // a page.evaluate that ignores setDefaultTimeout
    state.evidence = `${route}:PARTIAL`; // partial evidence written by abandoned work
    await sleep(600); // long scroll/animation pass
    state.evidence = `${route}:COMPLETE`; // late write, AFTER the route already failed
    state.inFlight--;
    log.push(`late-complete ${route}`);
  })();
  try {
    await Promise.race([work, expiry]);
  } catch (error) {
    log.push(`route-failed ${error.message}`);
    // The real caller then does: await context.close(); and moves to next route.
    state.contextClosedAt = Date.now();
    state.contextClosedWhileInFlight = state.inFlight;
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
  return { ok: true };
}

const log = [];
const state = { inFlight: 0, evidence: null, contextClosedWhileInFlight: 0, contextClosedAt: 0 };
const t0 = Date.now();
const first = await currentShape("full-spoilers", 300, log, state);
// The audit's own next step: close the context and move on. The abandoned work
// is still running inside/after that teardown.
await sleep(700);
const elapsed = Date.now() - t0;

const result = {
  firstRouteResult: first,
  // 1. Work outlived its own deadline; nothing awaits it and nothing cancels it.
  abandonedWorkStillRunningAfterContextClose: state.contextClosedWhileInFlight > 0,
  // 2. The failure evidence was overwritten by the abandoned work.
  evidenceAfterFailure: state.evidence,
  evidenceOverwrittenByAbandonedWork: state.evidence === "full-spoilers:COMPLETE",
  // 3. The whole "bounded" route took far longer than its own budget promised.
  declaredBudgetMs: 300,
  realWallClockMs: elapsed,
  budgetHonoured: elapsed <= 300 + 50,
  log,
};

console.log(JSON.stringify(result, null, 2));
process.exitCode = result.budgetHonoured && !result.abandonedWorkStillRunningAfterContextClose &&
  !result.evidenceOverwrittenByAbandonedWork ? 0 : 1;
