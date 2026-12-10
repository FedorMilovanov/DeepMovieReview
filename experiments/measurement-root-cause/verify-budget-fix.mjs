// Three measurements, taken at the moment the budget returns and afterwards.
// The defect is not "the promise settles late" — Promise.race settles on time.
// The defect is that nothing is cancelled, so the failed route's work keeps
// running into the NEXT route (competing for one browser/GPU), overwrites the
// evidence the failure just wrote, and keeps the process alive.
import { withRouteBudget as fixedBudget } from "./with-route-budget.fixed.mjs";
const sleep = ms => new Promise(r => setTimeout(r, ms));

const currentBudget = async (label, work, budgetMs) => {
  let timer;
  const expiry = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label}: exceeded ${budgetMs} ms`)), budgetMs); });
  return Promise.race([work(), expiry]).finally(() => clearTimeout(timer));
};

async function measure(name, budget) {
  const state = { inFlight: 0, evidence: null, lateCompletion: false, cancelled: false };
  const t0 = Date.now();
  let error, settledAt;
  try {
    await budget("route-3", async (signal) => {
      state.inFlight++;
      try {
        await sleep(50);
        state.evidence = "PARTIAL";
        if (signal) {
          await new Promise((_, rej) => signal.addEventListener("abort", () => { state.cancelled = true; rej(signal.reason); }, { once: true }));
        } else {
          // No signal: nothing can stop this, which is the whole problem.
          await sleep(500);
        }
        state.evidence = "COMPLETE";
        state.lateCompletion = true;
      } finally { state.inFlight--; }
    }, 200);
  } catch (e) { error = e; settledAt = Date.now(); }
  const inFlightAtReturn = state.inFlight;
  await sleep(700); // give abandoned work every chance to do damage
  return {
    name,
    returnedAfterMs: settledAt - t0,
    // 1. Work still running when the audit moved on to the next route.
    abandonedWorkRunningAtReturn: inFlightAtReturn > 0,
    // 2. Cancellation actually requested?
    cancelled: state.cancelled,
    // 3. Did the abandoned work overwrite the failure evidence afterwards?
    evidenceAtReturn: "PARTIAL",
    evidenceAfterAwaiting: state.evidence,
    evidenceOverwritten: state.evidence === "COMPLETE",
    flaggedAsBudgetFailure: !!error?.budgetExceeded,
  };
}

const current = await measure("current Promise.race (no cancellation)", currentBudget);
const fixed = await measure("fixed Promise.race + AbortController", fixedBudget);
console.log(JSON.stringify({ current, fixed }, null, 2));

const ok =
  current.abandonedWorkRunningAtReturn === true && current.cancelled === false && current.evidenceOverwritten === true &&
  fixed.abandonedWorkRunningAtReturn === false && fixed.cancelled === true && fixed.evidenceOverwritten === false &&
  current.flaggedAsBudgetFailure === false && fixed.flaggedAsBudgetFailure === true;
console.log(ok ? "VERDICT: root cause reproduced on the current shape, eliminated on the fixed one" : "VERDICT: INCOMPLETE");
process.exitCode = ok ? 0 : 1;
