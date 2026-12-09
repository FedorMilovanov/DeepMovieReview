// Does the evidence a failed run produces actually survive to the artifact?
//
// Every `if: always()` publish/upload step in ci.yml inherits the job's remaining
// budget. When the audit before it consumed the cap — which is exactly the case
// the watchdog was written for — those steps run with no time left, and the
// failure is recorded as "no evidence" rather than "the audit hung".
//
// Measured on run 48207656346, job Rendered contrast (chromium):
//   step 7 (the audit)   : cancelled by a higher-priority request
//   step 8 (publish)     : failure  ENOENT a11y-report/summary.json
//   step 9 (preserve)    : success  (nothing to preserve)
// The publish step was not wrong; there was no summary to publish, because the
// audit never reached its own writeEvidence().
//
//   node experiments/measurement-root-cause/evidence-survival.mjs
//
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const REPO = "FedorMilovanov/DeepMovieReview";
const readAt = (ref, path) => Buffer.from(
  execFileSync("gh", ["api", `repos/${REPO}/contents/${path}?ref=${ref}`, "--jq", ".content"],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 60000 }).replace(/\s+/g, ""), "base64").toString("utf8");

/** Parse job caps and the budget of each `if: always()` step. */
export function auditEvidenceSteps(ciYml) {
  const lines = ciYml.split("\n");
  const jobs = [];
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const job = /^  ([a-zA-Z0-9_-]+):\s*$/.exec(lines[i]);
    if (job && !["pull_request", "push"].includes(job[1])) {
      current = { id: job[1], capMinutes: null, steps: [] };
      jobs.push(current);
    }
    if (!current) continue;
    const cap = /^    timeout-minutes:\s*(\d+)/.exec(lines[i]);
    if (cap && current.capMinutes === null) current.capMinutes = Number(cap[1]);
    if (/^      - (name|uses):/.test(lines[i])) {
      const block = [];
      for (let k = i + 1; k < Math.min(i + 14, lines.length); k++) {
        if (/^      - (name|uses):/.test(lines[k])) break;
        block.push(lines[k]);
      }
      if (!block.some(line => line.includes("always()"))) continue;
      const own = block.find(line => /^        timeout-minutes:/.test(line));
      const label = (lines[i].split("name:")[1] ?? lines[i].split("uses:")[1] ?? "?").trim().slice(0, 46);
      current.steps.push({ label, ownBudgetMinutes: own ? Number(own.split(":")[1].trim()) : null });
    }
  }
  return jobs;
}

const ci = readAt("c54249a", ".github/workflows/ci.yml");
const jobs = auditEvidenceSteps(ci);
const allSteps = jobs.flatMap(job => job.steps.map(step => ({ ...step, job: job.id, capMinutes: job.capMinutes })));
const inherited = allSteps.filter(step => step.ownBudgetMinutes === null);

const report = {
  jobs: jobs.length,
  alwaysSteps: allSteps.length,
  // The defect: these run after a failure, inside a budget the failure spent.
  stepsWithOwnBudget: allSteps.length - inherited.length,
  stepsInheritingTheJobBudget: inherited.length,
  byJob: Object.fromEntries(jobs.filter(job => job.steps.length)
    .map(job => [job.id, { capMinutes: job.capMinutes, alwaysSteps: job.steps.length,
      inheriting: job.steps.filter(step => step.ownBudgetMinutes === null).length }])),
  inherited,
};

console.log(JSON.stringify(report, null, 2));

console.log(`
A step with no budget of its own has, in the worst case, zero time left: it runs
in a job whose cap the previous step just consumed. That is not a theoretical
worry. Run 48207656346 recorded exactly this shape - the publish step failed with
"ENOENT: no such file or directory, open 'a11y-report/summary.json'" because the
audit never got to write it, and the run therefore reports "evidence transport
failure" instead of "the audit was cancelled".

The watchdog fix (AUDIT_BUDGET_MS derived from the cap with a publish reserve)
protects the audit's own writeEvidence(). It cannot protect a publish step that
starts after the job budget is gone. Those two need the same treatment: reserve
the time before the audit starts, rather than hoping there is some left after.
`);

assert.equal(allSteps.some(step => step.job === "rendered-contrast"), true,
  "the contrast lane must contribute always() steps, or this analysis is looking at the wrong job");
assert.ok(inherited.length > 0,
  "at least one evidence step inherits the job budget; if this drops to zero the claim is stale");
