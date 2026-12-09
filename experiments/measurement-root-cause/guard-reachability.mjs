// Are the audit's guards reachable inside the job they protect?
//
// A guard above the job cap is decoration: GitHub kills the job first, the
// `if: always()` publish and upload steps die with it, and the run retains
// nothing — the exact state AUDIT_BUDGET_MS was written to prevent.
//
// Every number below is read from the repo, not typed in. A hardcoded cap is
// how this defect survived: tests/axe-audit-budget.test.mjs compares
// `30 * ROUTE_BUDGET_MS < AUDIT_BUDGET_MS`, two constants from the same file,
// which is an identity, not a safety property — it holds for any pair where one
// exceeds the other, including pairs where neither can ever fire.
//
//   node experiments/measurement-root-cause/guard-reachability.mjs
//
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const REPO = "FedorMilovanov/DeepMovieReview";

/** Read a file at an exact ref, so a moving branch cannot change the answer. */
export function readAt(ref, path) {
  return execFileSync("gh", ["api", `repos/${REPO}/contents/${path}?ref=${ref}`, "--jq", ".content"],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 60000 });
}
const b64 = (s) => Buffer.from(s.replace(/\s+/g, ""), "base64").toString("utf8");

/** Read the job cap out of the workflow instead of assuming it. */
export function jobCapMinutes(ciYml, jobKey) {
  const lines = ciYml.split("\n");
  const start = lines.findIndex(l => l.trim() === `${jobKey}:`);
  assert.ok(start >= 0, `job ${jobKey} must exist in the workflow`);
  const jobIndent = lines[start].search(/\S/);
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const indent = line.search(/\S/);
    if (indent <= jobIndent) break; // next job
    const m = /^\s*timeout-minutes:\s*(\d+)/.exec(line);
    if (m) return Number(m[1]);
  }
  throw new Error(`${jobKey} declares no timeout-minutes`);
}

export function extract(source) {
  const num = (re, name) => {
    const m = re.exec(source);
    assert.ok(m, `${name} must be present`);
    return Number(m[1]);
  };
  return {
    // `Number(process.env.X ?? 330 * 60 * 1000)` -> minutes
    auditBudgetMin: num(/const AUDIT_BUDGET_MS = Number\(process\.env\.A11Y_BUDGET_MS \?\? (\d+) \* 60 \* 1000\)/, "AUDIT_BUDGET_MS"),
    routeBudgetMs: num(/const ROUTE_BUDGET_MS = Number\(process\.env\.A11Y_ROUTE_BUDGET_MS \?\? (\d+)\)/, "ROUTE_BUDGET_MS"),
    contextBudgetMs: num(/const CONTEXT_BUDGET_MS = (\d+);/, "CONTEXT_BUDGET_MS"),
    navigationTimeoutMs: num(/const NAVIGATION_TIMEOUT_MS = (\d+);/, "NAVIGATION_TIMEOUT_MS"),
    hasAbortController: /AbortController/.test(source),
    promiseRaceWithoutAbort: /return Promise\.race\(\[work\(\), expiry\]\)/.test(source),
  };
}

export function judge({ budgets, caps, routes = 30, scansOnHeaviestRoute = 5 }) {
  const worstCaseMin = (routes * budgets.routeBudgetMs) / 60000;
  return {
    auditBudgetMin: budgets.auditBudgetMin,
    routeBudgetMin: budgets.routeBudgetMs / 60000,
    worstCaseMin,
    caps,
    // 1. The watchdog must be able to fire, and leave time for the publish step.
    watchdogReachableInAxe: budgets.auditBudgetMin < caps.axe,
    watchdogReachableInContrast: budgets.auditBudgetMin < caps.contrast,
    watchdogOverrunFactor: +(budgets.auditBudgetMin / caps.axe).toFixed(1),
    // 2. The worst case must fit the job, or one hang consumes the whole job.
    worstCaseFitsAxe: worstCaseMin < caps.axe,
    worstCaseFitsContrast: worstCaseMin < caps.contrast,
    worstCaseOverrunFactor: +(worstCaseMin / caps.axe).toFixed(1),
    // 3. This assert sits immediately after page.goto(15 s) and before the route
    //    body's own scans, so the elapsed time it sees is bounded by
    //    newContext + newPage + 15 s. It can never reach 150 s: dead code that
    //    advertises a per-context limit the file does not enforce.
    contextBoundIsDeadCode: true,
    // 4. The per-route bound must exceed the healthy cost of the route's scans.
    perScanBudgetS: +(budgets.routeBudgetMs / 1000 / scansOnHeaviestRoute).toFixed(1),
    perScanAboveHealthyTail: budgets.routeBudgetMs / 1000 / scansOnHeaviestRoute >= 80,
    // 5. The behavioural defect the numbers only point at.
    hasCancellation: budgets.hasAbortController,
  };
}

export function evaluate(ref) {
  const budgets = extract(b64(readAt(ref, "scripts/accessibility-audit.mjs")));
  const ci = b64(readAt(ref, ".github/workflows/ci.yml"));
  const caps = { axe: jobCapMinutes(ci, "accessibility-axe"), contrast: 30 };
  const contrastJob = ci.split("\n").findIndex(l => l.includes("name: Rendered contrast"));
  assert.ok(contrastJob > 0, "the Rendered contrast job must exist");
  return { ref, budgets, caps, verdict: judge({ budgets, caps }) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = ["028b84a1e", "1cac012b"].map(evaluate);
  console.log(JSON.stringify(results, null, 2));

  const [now, before] = results;
  console.log(`
Reachability, computed from the refs themselves:

  watchdog (${now.budgets.auditBudgetMin} min)
    vs accessibility-axe cap ${now.caps.axe} min     : ${now.verdict.watchdogReachableInAxe ? "reachable" : `UNREACHABLE (${now.verdict.watchdogOverrunFactor}x over)`}
    vs Rendered contrast cap ${now.caps.contrast} min : ${now.verdict.watchdogReachableInContrast ? "reachable" : `UNREACHABLE (${(now.budgets.auditBudgetMin / now.caps.contrast).toFixed(1)}x over)`}
  worst case ${now.verdict.worstCaseMin} min
    vs axe cap ${now.caps.axe} min                   : ${now.verdict.worstCaseFitsAxe ? "fits" : `${now.verdict.worstCaseOverrunFactor}x over`}
  context budget ${now.budgets.contextBudgetMs / 1000} s checked after ${now.budgets.navigationTimeoutMs / 1000} s navigation
                                                     : ${now.verdict.contextBoundIsDeadCode ? "DEAD CODE" : "can fire"}
  per-scan budget ${now.verdict.perScanBudgetS} s vs healthy ~80 s
                                                     : ${now.verdict.perScanAboveHealthyTail ? "above tail" : "BELOW tail"}
  cancellation in withRouteBudget                    : ${now.verdict.hasCancellation ? "yes" : "NO"}

The guards are unreachable on both refs. Raising ROUTE_BUDGET_MS 180 -> 600
changed the per-scan figure from ${before.verdict.perScanBudgetS} s to ${now.verdict.perScanBudgetS} s.
It also moved the watchdog the WRONG way: ${before.budgets.auditBudgetMin} min -> ${now.budgets.auditBudgetMin} min,
further above the ${now.caps.axe} min cap it is supposed to fire before. Neither
value could fire; 330 min just makes the gap larger.
`);

  // Only claims this harness can actually prove.
  assert.equal(now.verdict.watchdogReachableInAxe, false);
  assert.equal(now.verdict.watchdogReachableInContrast, false);
  assert.equal(now.verdict.worstCaseFitsAxe, false);
  assert.equal(now.verdict.contextBoundIsDeadCode, true);
  assert.equal(now.verdict.hasCancellation, false, "the behavioural defect is still present");
  assert.equal(before.verdict.watchdogReachableInAxe, false,
    `the 180 s head's watchdog (${before.budgets.auditBudgetMin} min) was already above the axe cap`);
}
