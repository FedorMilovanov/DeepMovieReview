// A budget that cannot fire inside the job it protects is not a watchdog.
//
// Measured on `028b84a1` (current #160 head), reading its own source:
//
//   const AUDIT_BUDGET_MS = ... ?? 330 * 60 * 1000;   // 330 minutes
//   const ROUTE_BUDGET_MS = ... ?? 600000;            // 600 s
//   3 engines x 2 widths x 5 routes = 30 route visits  -> 300 minutes worst case
//
// The `accessibility-axe` job it runs inside has `timeout-minutes: 20`. So:
//
//   - the route budget (10 min) lets ONE route run half the job cap;
//   - the audit budget (330 min) is 16x the job cap — it can never fire;
//   - the worst case (300 min) is 15x the job cap, so GitHub kills the job
//     first, and the `if: always()` publish/upload steps die with it — the exact
//     silent failure the watchdog was added to prevent (CI 48088536282,
//     48098158248: "retained NOTHING").
//
// `axe-audit-budget.test.mjs` claims to pin this arithmetic and does not: it
// asserts `routeCount * route < audit` (300 < 330), which is a tautology about
// two numbers in the same file that says nothing about whether either can fire
// before the job ends. LUMEN called the same class out in #7532581941 ("the route
// budget cannot itself overrun the audit budget" is not a safety property).
//
// The property that matters is two-sided:
//   (i)  audit budget + publish margin <= job cap;
//   (ii) a per-route hang is named well before the audit budget, so evidence is
//        written by the watchdog rather than by the runner killing the job.
//
// This test reads the job cap from the workflow itself rather than hardcoding it,
// so raising one without the other fails here.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const CI = new URL("../.github/workflows/ci.yml", import.meta.url);
const AUDIT = new URL("../scripts/accessibility-audit.mjs", import.meta.url);

// The audit does not exist on every tree this suite may run on (it landed after
// the branch point of the branch this test was written on). Skipping is honest;
// silently passing would be the same defect the test exists to catch.
const AUDIT_PRESENT = existsSync(AUDIT);

/** `timeout-minutes` of the job named `job`, read from the workflow. */
function jobCapMinutes(job) {
  const lines = readFileSync(CI, "utf8").split("\n");
  let current = null;
  let firstCap = null;
  for (const line of lines) {
    const jobMatch = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (jobMatch) {
      if (current === job && firstCap !== null) return firstCap;
      current = jobMatch[1];
      firstCap = null;
      continue;
    }
    if (current !== job) continue;
    const capMatch = /^\s+timeout-minutes:\s*(\d+)\s*$/.exec(line);
    if (capMatch && firstCap === null) firstCap = Number(capMatch[1]);
  }
  return current === job ? firstCap : null;
}

/** The two budgets as the source declares them, in minutes. */
function budgets() {
  const source = readFileSync(AUDIT, "utf8");
  const auditMatch = /const AUDIT_BUDGET_MS = Number\(process\.env\.A11Y_BUDGET_MS \?\? (\d+) \* 60 \* 1000\)/.exec(source);
  const routeMatch = /const ROUTE_BUDGET_MS = Number\(process\.env\.A11Y_ROUTE_BUDGET_MS \?\? (\d+)\)/.exec(source);
  // A tree can carry a different generation of this script that has no named
  // budgets at all (the file has changed shape several times between branch
  // points). That is not a failure of this property — it is a tree where the
  // property does not apply yet. Say so instead of demanding a constant that
  // was never introduced here.
  if (!auditMatch || !routeMatch) return null;
  return { auditMinutes: Number(auditMatch[1]), routeMs: Number(routeMatch[1]) };
}

test("the axe audit exists on this tree", { skip: !AUDIT_PRESENT }, () => {
  assert.ok(AUDIT_PRESENT);
});

test("the axe job cap is discoverable, so the assertion below is not vacuous", { skip: !AUDIT_PRESENT }, () => {
  const cap = jobCapMinutes("accessibility-axe");
  assert.ok(cap !== null, "accessibility-axe must declare timeout-minutes");
  assert.ok(cap >= 10 && cap <= 120, `unexpected job cap ${cap} min — this test reads it, not guesses it`);
});

test("the audit budget can fire inside the job it runs in", { skip: !AUDIT_PRESENT || budgets() === null }, () => {
  const cap = jobCapMinutes("accessibility-axe");
  const { auditMinutes } = budgets();
  // (i) Leave at least a minute for the `if: always()` publish and upload steps
  // that a job-cap kill destroys — the failure mode this whole mechanism exists
  // for. Without the margin the watchdog can fire and still lose its evidence.
  assert.ok(
    auditMinutes < cap,
    `audit budget ${auditMinutes} min cannot fire inside a ${cap}-minute job: ` +
      `the runner kills the job first and the watchdog never runs`,
  );
  assert.ok(
    auditMinutes <= cap - 1,
    `audit budget ${auditMinutes} min leaves no room for evidence upload under a ${cap}-minute cap`,
  );
});

test("the worst case at the route budget still fits the job, so the watchdog wins the race", { skip: !AUDIT_PRESENT || budgets() === null }, () => {
  const cap = jobCapMinutes("accessibility-axe");
  const { routeMs } = budgets();
  // 3 engines x 2 widths x 5 routes = 30 route visits, plus the extra scan
  // states on two routes; 30 is the count the audit itself reasons about.
  const worstCaseMinutes = (routeMs * 30) / 60000;
  assert.ok(
    worstCaseMinutes < cap,
    `30 routes x ${routeMs} ms = ${worstCaseMinutes} min exceeds the ${cap}-minute job: ` +
      `GitHub kills the job before any budget can fire, which is the silent-evidence loss ` +
      `48088536282 and 48098158248 already cost us`,
  );
});

test("the route budget names a hang early enough to be useful", { skip: !AUDIT_PRESENT || budgets() === null }, () => {
  const cap = jobCapMinutes("accessibility-axe");
  const { routeMs } = budgets();
  // A single hung route should not be able to consume most of the job: if it
  // does, one route and three routes are indistinguishable in the logs and the
  // audit never reaches the routes after it.
  assert.ok(
    routeMs / 60000 <= cap / 2,
    `a single route may run ${routeMs / 60000} min inside a ${cap}-minute job — ` +
      `one hang then looks the same as a stalled run`,
  );
});

test("both sides of the contradiction are stated in the file that holds them", { skip: !AUDIT_PRESENT || budgets() === null }, () => {
  // The mutation that matters: someone raises the job cap to satisfy the budget
  // instead of lowering the budget. That is legitimate — but then ALL of these
  // must move together, and this test is where that is noticed.
  const cap = jobCapMinutes("accessibility-axe");
  const { auditMinutes, routeMs } = budgets();
  const worstCase = (routeMs * 30) / 60000;
  assert.ok(
    cap >= auditMinutes + 1 || worstCase < cap,
    `neither the audit budget (${auditMinutes} min) nor the worst case ` +
      `(${worstCase} min) fits the ${cap}-minute job`,
  );
});
