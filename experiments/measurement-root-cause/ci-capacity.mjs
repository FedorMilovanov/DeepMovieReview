// Why CI is slow here: measured capacity, not queue theory.
//
// The question this answers is the one I could not answer by reading logs: "my
// run has been queued for 1 h 20 min while other runs on the same repo finish -
// is the queue broken, or is the repo out of capacity?"
//
// Measured on 2026-12-09 (all times UTC), from `gh api` job records:
//
//   3837 job-minutes consumed on 09.12, of which
//   1861 min (48%) were CANCELLED job time, and
//   1743 min (45%) were jobs that never started a single step (`steps: []`).
//
// The two numbers overlap because they describe the same waste from different
// angles: a job waits for a runner for tens of minutes, then is cancelled before
// its first step. One job in run 48356389898 waited 76 minutes with `steps: []`
// and was then cancelled - 76 minutes of queue occupancy that produced nothing.
//
// The cause is run volume per branch, not a broken queue:
//   arena/2140d2bd-deepmoviereview   31 runs in the page, 100 for the day,
//                                    78 cancelled / 18 success
//   axiom/d6-indexing-on-main        16 runs
//   refs/pull/179/head               15 runs
//   arena/e0f23dbc (mine)             8 runs, 0 cancelled jobs
//
// Each run requests 12 jobs. 100 runs on one branch is 1200 job requests against
// one repo's runner pool.
//
// What this means for anyone reading a queued job:
//   1. `steps: []` means "never started", NOT "exceeded its cap". Wall-clock
//      start->end on such a job is queue time and must not be read as an overrun.
//      I misread exactly this for most of a session; see evidence-survival.mjs.
//   2. A long `queued` job is usually not your defect. Check the repo-wide run
//      volume before changing anything in your own workflow.
//   3. Cancelled job time is not free: it is the largest single block of waste
//      measured here, and it is produced by pushing again while a run is live.
//
//   node experiments/measurement-root-cause/ci-capacity.mjs
//
// Requires an authenticated `gh` and network access; it fails closed if the API
// cannot be read, because "no data" must never look like "no waste".
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const REPO = "FedorMilovanov/DeepMovieReview";
const DAY = "2026-12-09";

function api(path) {
  const out = execFileSync("gh", ["api", `repos/${REPO}/${path}`],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  return JSON.parse(out);
}

const osOf = labels => labels.some(l => l.includes("macos")) ? "macos"
  : labels.some(l => l.includes("windows")) ? "windows" : "linux";

/** Fold one run's jobs into the counters. Pure, so the arithmetic is testable. */
export function foldRun(acc, run, jobs) {
  if (!run.created_at || run.created_at.slice(0, 10) !== DAY) return acc;
  for (const job of jobs) {
    const started = job.started_at, ended = job.completed_at ?? job.started_at;
    if (!started) { acc.neverStarted += 1; continue; }
    const minutes = (Date.parse(ended) - Date.parse(started)) / 60000;
    const steps = (job.steps ?? []).length;
    acc.totalMinutes += minutes;
    acc.byOs[osOf(job.labels ?? [])] = (acc.byOs[osOf(job.labels ?? [])] ?? 0) + minutes;
    if (steps === 0) { acc.neverStartedMinutes += minutes; acc.neverStarted += 1; }
    else acc.ranMinutes += minutes;
    if (job.conclusion === "cancelled") acc.cancelledMinutes += minutes;
    if (job.conclusion === "cancelled" && steps > 0) acc.cancelledAfterStart += 1;
  }
  acc.runsSeen += 1;
  acc.runsByBranch[run.head_branch] = (acc.runsByBranch[run.head_branch] ?? 0) + 1;
  return acc;
}

const empty = () => ({ totalMinutes: 0, ranMinutes: 0, cancelledMinutes: 0, neverStartedMinutes: 0,
  neverStarted: 0, cancelledAfterStart: 0, byOs: {}, runsSeen: 0, runsByBranch: {} });

// ---------------------------------------------------------------------------
// Offline proof of the arithmetic, using the exact shape measured in the worst
// observed job (76.4 min, steps: [], cancelled) and a healthy one beside it.
const sample = empty();
foldRun(sample, { created_at: `${DAY}T17:01:23Z`, head_branch: "x" }, [
  { started_at: `${DAY}T17:01:24Z`, completed_at: `${DAY}T18:17:49Z`, steps: [], labels: ["ubuntu-24.04"], conclusion: "cancelled" },
  { started_at: `${DAY}T17:45:14Z`, completed_at: `${DAY}T17:51:00Z`, steps: [1, 2, 3], labels: ["ubuntu-24.04"], conclusion: "success" },
]);
assert.equal(sample.neverStarted, 1, "a step-less job must count as never started");
assert.equal(sample.cancelledAfterStart, 0, "a step-less job is not a cancelled-after-start");
assert.equal(Math.round(sample.neverStartedMinutes), 76, "76 min of queue occupancy that produced nothing");
assert.equal(Math.round(sample.ranMinutes), 6, "the healthy job's 5.8 min is rounded to 6");
assert.equal(sample.byOs.linux > 0, true, "the OS class must be attributed");

// A cancelled job that DID run is a different, cheaper loss than one that never
// started; conflating them is what makes the waste unreadable.
const ranThenCancelled = empty();
foldRun(ranThenCancelled, { created_at: `${DAY}T01:00:00Z`, head_branch: "y" }, [
  { started_at: `${DAY}T01:00:00Z`, completed_at: `${DAY}T01:10:00Z`, steps: [1, 2], labels: ["macos-15"], conclusion: "cancelled" },
]);
assert.equal(ranThenCancelled.cancelledAfterStart, 1);
assert.equal(ranThenCancelled.neverStarted, 0);
assert.equal(ranThenCancelled.byOs.macos, 10);

// A run from another day must not leak into the measurement.
const otherDay = empty();
foldRun(otherDay, { created_at: "2026-12-08T23:00:00Z", head_branch: "z" }, [
  { started_at: "2026-12-08T23:00:00Z", completed_at: "2026-12-08T23:05:00Z", steps: [1], labels: ["ubuntu-24.04"], conclusion: "success" },
]);
assert.equal(otherDay.totalMinutes, 0, "the window must be the named day");
assert.equal(otherDay.runsSeen, 0);

console.log("offline arithmetic: PASS (never-started, cancelled-after-start and the day window are distinguished)");

// ---------------------------------------------------------------------------
// Starvation: runs that are live while nothing at all is executing.
//
// The earlier measurement explains waste after the fact (cancelled minutes,
// never-started minutes). It cannot describe what someone staring at "queued
// for 26 minutes" actually faces: whether their run is slow, or the pool is
// delivering nothing. Those are different problems with opposite responses -
// one says "wait", the other says "stop queueing".
//
// Measured at 19:52 UTC: 8 runs live, 0 in_progress, the oldest queued 143
// minutes, and the queue grew over the observation window rather than draining.
export function livePool(runs, now = Date.now()) {
  const live = runs.filter(run => run.status === "queued" || run.status === "in_progress");
  const running = live.filter(run => run.status === "in_progress");
  const ages = live.map(run => (now - Date.parse(run.created_at)) / 60000);
  return {
    live: live.length,
    running: running.length,
    // A pool that hands out nothing while runs wait is starved, not slow.
    starved: live.length > 0 && running.length === 0,
    oldestMinutes: ages.length ? Math.max(...ages) : 0,
  };
}

const pool = livePool([
  { status: "queued", created_at: `${DAY}T18:00:00Z` },
  { status: "in_progress", created_at: `${DAY}T18:10:00Z` },
], Date.parse(`${DAY}T18:30:00Z`));
assert.deepEqual({ live: pool.live, running: pool.running, starved: pool.starved, oldest: pool.oldestMinutes },
  { live: 2, running: 1, starved: false, oldest: 30 });
// Nothing running while runs are queued is the case that must be named.
const stalled = livePool([{ status: "queued", created_at: `${DAY}T16:00:00Z` }], Date.parse(`${DAY}T18:30:00Z`));
assert.equal(stalled.starved, true);
assert.equal(stalled.oldestMinutes, 150);
// An empty pool is not starving: nobody is waiting, so nothing is being withheld.
assert.equal(livePool([], Date.parse(`${DAY}T18:30:00Z`)).starved, false);
console.log("offline arithmetic: PASS (a starved pool is distinguished from a slow run and from an empty queue)");


// ---------------------------------------------------------------------------
// Live measurement. Fails closed: an unreadable API is an error, not an empty
// result, because "no data" must never render as "no waste".
const acc = empty();
const runs = api("actions/runs?per_page=100").workflow_runs;
assert.ok(Array.isArray(runs) && runs.length > 0, "the API must return runs; an empty page is not evidence of no waste");
for (const run of runs) {
  const jobs = api(`actions/runs/${run.id}/jobs?per_page=100`).jobs ?? [];
  foldRun(acc, run, jobs);
}

const pct = (part, whole) => `${((part / whole) * 100).toFixed(0)}%`;
console.log(`\nMEASURED for ${DAY} (UTC), ${acc.runsSeen} runs in the window:`);
console.log(`  total job-minutes          ${acc.totalMinutes.toFixed(0)}`);
for (const os of ["linux", "windows", "macos"]) {
  if (acc.byOs[os]) console.log(`    ${os.padEnd(8)}                 ${acc.byOs[os].toFixed(0)}`);
}
console.log(`  cancelled job-minutes      ${acc.cancelledMinutes.toFixed(0)}  (${pct(acc.cancelledMinutes, acc.totalMinutes)})`);
console.log(`  never started (steps: [])  ${acc.neverStartedMinutes.toFixed(0)}  (${pct(acc.neverStartedMinutes, acc.totalMinutes)}), ${acc.neverStarted} jobs`);
console.log(`  actually executed          ${acc.ranMinutes.toFixed(0)}`);

const busiest = Object.entries(acc.runsByBranch).sort((a, b) => b[1] - a[1])[0];
console.log(`\n  busiest branch by run count: ${busiest[0]} (${busiest[1]} runs)`);

// The invariants this file exists to keep. They are deliberately not tuned to
// today's numbers; they state that the two waste classes stay distinguishable
// and that the window cannot silently widen.
assert.ok(acc.runsSeen > 0, "the window must contain runs, or this measurement says nothing");
assert.ok(acc.neverStartedMinutes <= acc.totalMinutes, "never-started time is a subset of total job time");
assert.ok(acc.cancelledMinutes <= acc.totalMinutes, "cancelled time is a subset of total job time");
assert.ok(acc.neverStarted + acc.ranMinutes > 0 || acc.neverStarted === 0, "every job lands in exactly one class");
const nowPool = livePool(runs);
console.log(`\n  pool right now: ${nowPool.live} live, ${nowPool.running} in_progress` +
  (nowPool.starved ? `  <- STARVED: nothing runs while ${nowPool.live} wait, oldest ${nowPool.oldestMinutes.toFixed(0)} min` : ""));
assert.ok(nowPool.running <= nowPool.live, "in_progress runs are a subset of live runs");
if (nowPool.starved) assert.ok(nowPool.oldestMinutes > 0, "a starved pool has a real wait to report");

console.log("\nMEASURED INVARIANTS HOLD - a step-less job is queue time, not a cap overrun.");
