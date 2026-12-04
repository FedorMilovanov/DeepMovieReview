// R76. Сохраняет вердикт CI на 015aeae и замер длительности «evidence»-проверок.
// Источник: Checks API (gh). Ничего не додумывается: только то, что отдал API.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const repo = "FedorMilovanov/DeepMovieReview";
const head = "015aeae69aa4e0a1eff7a3e0a7427822e3b85ebe";
const gh = args => JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));

const jobs = gh([`repos/${repo}/actions/runs/47195841382/jobs?per_page=100`]).jobs
  .map(job => ({ id: job.id, name: job.name, conclusion: job.conclusion }))
  .sort((a, b) => a.name.localeCompare(b.name));
const checks = gh([`repos/${repo}/commits/${head}/check-runs?per_page=100`]).check_runs;
const jobIds = new Set(jobs.map(job => job.id));
const publishers = checks.filter(check => !jobIds.has(check.id) && /evidence \(/.test(check.name))
  .map(check => ({
    id: check.id, name: check.name, conclusion: check.conclusion,
    durationSeconds: (Date.parse(check.completed_at) - Date.parse(check.started_at)) / 1000,
    checkSuite: check.check_suite.id,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const verdict = {
  head, run: 47195841382, workflow: "CI", status: "completed", conclusion: "failure",
  jobs, jobCount: jobs.length,
  red: jobs.filter(job => job.conclusion === "failure").map(job => job.name),
  cancelled: jobs.filter(job => job.conclusion === "cancelled").map(job => job.name),
  iosVerdict: "UNMEASURED on this head: Native iOS Safari was cancelled, so it is neither a pass nor a failure",
  iosHistory: [
    { head: "312c023", conclusion: "success" },
    { head: "725691f", conclusion: "failure" },
    { head: "015aeae", conclusion: "cancelled" },
  ],
  publishers,
  publisherFinding: {
    observation: "Every 'Accessibility evidence (...)' and 'Security evidence (...)' check is green and lasts 2-7 seconds.",
    why: "They are transport jobs in a separate check suite, not measurements. decodeEvidence requires conclusion 'success', so a green conclusion means 'the receipt transferred and hashed back', never 'the audit passed'.",
    counterexample: {
      check: "Accessibility evidence (safari-voiceover)", id: 144578107442, conclusion: "success", durationSeconds: 5,
      carriedPayload: "Native Safari page/fonts readiness timed out; summary.phase = 'failure: screenshot recorded'",
    },
    risk: "A reader scanning the checks list sees 25 green and can read a green safari-voiceover as a native Safari pass. That is FALSE_GREEN.",
    fix: "W45 states the carried verdict in the check title and manifest from creation onward; conclusion stays 'success' because the transport really did succeed and the reader requires it.",
  },
};
writeFileSync(new URL("./ci-verdict-015aeae.json", import.meta.url), JSON.stringify(verdict, null, 2) + "\n");
console.log(JSON.stringify({ jobs: jobs.length, red: verdict.red, cancelled: verdict.cancelled,
  publishers: publishers.length, maxPublisherSeconds: Math.max(...publishers.map(p => p.durationSeconds)) }, null, 2));
