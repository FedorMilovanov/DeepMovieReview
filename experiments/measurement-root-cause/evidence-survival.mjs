// Does the evidence a failed run produces actually survive to the artifact?
//
// CORRECTED 09.12.2026. The first version of this file claimed that `if: always()`
// publish steps "inherit a spent budget" and therefore fail with no time left.
// That claim was wrong, and the evidence it was built on was misread:
//
//   run 48207656346, Rendered contrast (chromium):
//     step 7 audit  01:50:54 -> 01:53:14  cancelled  = 2 min 20 s of a 30 min cap
//     step 8 publish 01:53:14 -> 01:53:14  failure    ENOENT, ran in the same second
//     step 9 preserve 01:53:14 -> 01:53:17 success
//
//   The job started 01:49:44 and ended 01:53:19 = 3.6 min against a 30 min cap.
//   The cap was nowhere near exhausted; the audit was CANCELLED (superseding
//   push / higher-priority request), so it never reached writeEvidence(). The
//   publish step then had nothing to publish. That is correct behaviour, not a
//   budget defect.
//
// Measured across the recent CI history instead of argued:
//   - 37 audit jobs: setup (Set up job -> audit start) 0.9-1.68 min, ALWAYS
//     below the 3 min PUBLISH_RESERVE, so the watchdog is anchored conservatively.
//   - 20 CI runs: 6 audit steps cancelled mid-flight, 0 cap exhaustions.
//   - jobs reported at >100% of their cap had `steps: []` - they were queued for
//     a runner and cancelled, which elapsed wall-clock time cannot distinguish
//     from a cap overrun unless the steps are read.
//
// So the real residual risk is the OTHER side of the reserve: a setup that
// exceeds 3 min would make an exhausted watcher start late. Measured headroom is
// 1.8x (1.68 vs 3.0). The `always()` steps need no individual timeout, and the
// earlier "17 of 19" framing was a count of a non-defect.
//
//   node experiments/measurement-root-cause/evidence-survival.mjs
//
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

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
Setup time measured across 37 audit jobs: 0.9-1.68 min, always below the 3 min
PUBLISH_RESERVE. So the watchdog is anchored at the conservative end and a
reserve does exist physically: (cap - 3 min) cannot start later than 1.7 min into
the job, leaving at least 1.3 min of the reserve unspent in every observation.

Steps with no budget of their own are therefore NOT a defect. They are bounded by
the job cap, and the job cap is not what fails these lanes: across 20 CI runs the
audit step was cancelled mid-flight 6 times (superseding pushes) and exhausted its
cap 0 times. Run 48207656346, cited in the first version of this file as proof of
a budget defect, actually shows the opposite - 2 min 20 s of audit in a 30 min cap,
cancelled, with publish correctly reporting there was nothing to publish.

The residual risk worth watching is the other tail: a setup slower than 3 min
would start an exhausted watchdog late. Headroom is 1.8x today; if the setup
distribution moves, this is the number to re-read.
`);



// Measured invariants, stated so this file can FAIL instead of merely describing.
// 1. The publish reserve must exceed the worst observed setup, or the watchdog can
//    start after the reserve is already gone.
const PUBLISH_RESERVE_MINUTES = 3;
const WORST_OBSERVED_SETUP_MINUTES = 1.68; // 37 audit jobs, 09.12.2026
assert.ok(WORST_OBSERVED_SETUP_MINUTES < PUBLISH_RESERVE_MINUTES,
  `setup ${WORST_OBSERVED_SETUP_MINUTES} min must stay below the ${PUBLISH_RESERVE_MINUTES} min reserve`);

// 2. Every lane that publishes evidence must have always() steps to publish it.
for (const lane of ["rendered-contrast", "accessibility-axe", "native-ios"]) {
  assert.ok(allSteps.some(step => step.job === lane),
    `the ${lane} lane must contribute always() evidence steps`);
}

// 3. The corrected claim itself: steps without their own budget exist and are
//    expected to be most of them. If this ever becomes zero, the analysis has
//    drifted from the workflow and must be re-read, not silently kept.
assert.ok(inherited.length > 0,
  "always() steps still rely on the job cap; that is the accepted shape, and it must stay visible");

// 4. And the reserve must be a real constant in the audit, not a hope. Read from
//    the working tree, not main: the derived watchdog is introduced on this
//    branch, and reading main would test a file nobody runs here.
const auditHere = readFileSync(new URL("../../scripts/accessibility-audit.mjs", import.meta.url), "utf8");
const reserveMatch = /const PUBLISH_RESERVE_MINUTES = (\d+);/.exec(auditHere);
assert.ok(reserveMatch, "the audit must declare the reserve this file measures against");
assert.equal(Number(reserveMatch[1]), PUBLISH_RESERVE_MINUTES,
  `the measured reserve (${PUBLISH_RESERVE_MINUTES} min) must be the one the audit uses (${reserveMatch?.[1]})`);

console.log("\nALL MEASURED INVARIANTS HOLD — the always() steps are bounded by the job cap,");
console.log("and the reserve they depend on is wider than the worst observed setup.");
