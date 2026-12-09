import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// LUMEN 7532479591 raised this first and I confirmed the arithmetic; the gate on
// main checks the wrong pair, so the defect survived a test that looks like it
// covers it.
//
// On main c54249a, `accessibility-audit.mjs` declares
//
//     ROUTE_BUDGET_MS ?? 600000      (10 min per route)
//     AUDIT_BUDGET_MS ?? 330 min
//
// and `tests/axe-audit-budget.test.mjs` asserts only that
// `route * 30 < audit` — 300 min < 330 min. That is internally consistent and
// useless: the jobs that run the audit are capped at 20 min (axe, three
// engines, ci.yml:736) and 30 min (rendered contrast, ci.yml:1043). The GitHub
// runner kills the job at the cap, which also kills the `if: always()` publish
// and upload steps, so the failure retains nothing — the exact outcome the
// watchdog was added to prevent. A watchdog that cannot fire is not a
// watchdog.
//
// This test compares the budget the audit declares with the cap the workflow
// actually enforces. It reads both files, so changing either one has to keep
// the relation true.

const AUDIT = new URL("../scripts/accessibility-audit.mjs", import.meta.url);
const WORKFLOW = new URL("../.github/workflows/ci.yml", import.meta.url);

function auditBudgets(source) {
  const route = Number(/const ROUTE_BUDGET_MS = Number\(process\.env\.A11Y_ROUTE_BUDGET_MS \?\? (\d+)\)/.exec(source)?.[1]);
  const audit = Number(/const AUDIT_BUDGET_MS = Number\(process\.env\.A11Y_BUDGET_MS \?\? (\d+) \* 60 \* 1000\)/.exec(source)?.[1]);
  assert.ok(Number.isFinite(route) && route > 0, "the route budget must be a literal default the gate can read");
  assert.ok(Number.isFinite(audit) && audit > 0, "the audit budget must be a literal default the gate can read");
  return { routeMs: route, auditMs: audit * 60000 };
}

/**
 * The timeout of the job whose step runs `command`, read from the workflow.
 *
 * A job is a two-space key (`accessibility-axe:`), and its `name:` and
 * `timeout-minutes:` sit at four spaces inside it. Walking back from the step to
 * the nearest two-space key is the reliable way to the job, and it is the reason
 * an earlier version of this gate read zero jobs: it looked for `name:` at two
 * spaces, found a step's `- name:`, and fell over the `-`.
 *
 * It throws when the job has no cap, so the gate cannot pass by reading nothing.
 */
function jobCapMinutes(workflow, command) {
  const lines = workflow.split("\n");
  const step = lines.findIndex((line) => line.includes(command));
  assert.notEqual(step, -1, `no workflow step runs ${command}`);

  let jobStart = -1;
  for (let index = step; index >= 0; index--) {
    if (/^ {2}[a-zA-Z0-9_-]+:\s*$/.test(lines[index])) { jobStart = index; break; }
  }
  assert.notEqual(jobStart, -1, `no job encloses the step that runs ${command}`);
  const jobId = /^ {2}([a-zA-Z0-9_-]+):/.exec(lines[jobStart])[1];

  for (let index = jobStart + 1; index < lines.length; index++) {
    if (/^ {2}[a-zA-Z0-9_-]+:\s*$/.test(lines[index])) break; // next job
    const timeout = /^ {4}timeout-minutes: (\d+)$/.exec(lines[index]);
    if (timeout) return { name: jobId, cap: Number(timeout[1]) };
  }
  assert.fail(`job "${jobId}" runs ${command} but declares no timeout-minutes`);
}

// `accessibility-audit.mjs` is never named in ci.yml: both jobs reach it through
// a wrapper (`run-contrast-audit.mjs`, and the axe job runs the audit directly in
// a step that names no script at all). Looking only for the script's own name
// would read zero jobs and pass by reading nothing, so the entry points below
// are the ones the workflow actually contains.
const AUDIT_ENTRY_POINTS = ["scripts/run-contrast-audit.mjs", "npm run test:a11y"];

test("the audit's own budget fits the job cap that enforces it", () => {
  const source = readFileSync(AUDIT, "utf8");
  const workflow = readFileSync(WORKFLOW, "utf8");
  const { auditMs } = auditBudgets(source);

  const jobs = [
    jobCapMinutes(workflow, AUDIT_ENTRY_POINTS[0]),
    jobCapMinutes(workflow, AUDIT_ENTRY_POINTS[1]),
  ];
  for (const job of jobs) {
    assert.ok(
      auditMs <= job.cap * 60000,
      `the audit budget is ${auditMs / 60000} min but "${job.name}" is killed at ${job.cap} min: ` +
        `the watchdog can never fire, and the cap takes the evidence-publishing steps with it`,
    );
  }
});

test("the worst case of every route still fits the job cap", () => {
  // A watchdog that only bounds the total still lets the runner reach the cap
  // first: 30 bounded routes at 10 min each is 300 min. Whichever bound is
  // meant to save the evidence has to be the one the runner cannot pre-empt.
  const source = readFileSync(AUDIT, "utf8");
  const workflow = readFileSync(WORKFLOW, "utf8");
  const { routeMs } = auditBudgets(source);
  const routeCount = 3 * 2 * 5;

  for (const job of [
    jobCapMinutes(workflow, AUDIT_ENTRY_POINTS[0]),
    jobCapMinutes(workflow, AUDIT_ENTRY_POINTS[1]),
  ]) {
    assert.ok(
      routeMs * routeCount <= job.cap * 60000,
      `${routeCount} routes x ${routeMs / 60000} min = ${(routeMs * routeCount) / 60000} min, ` +
        `but "${job.name}" is killed at ${job.cap} min`,
    );
  }
});

test("the existing route-vs-audit arithmetic still holds", () => {
  // Keep main's own invariant so this gate cannot be satisfied by breaking it.
  const source = readFileSync(AUDIT, "utf8");
  const { routeMs, auditMs } = auditBudgets(source);
  assert.ok(routeMs * 30 < auditMs, "30 routes must still fit inside the declared audit budget");
});
