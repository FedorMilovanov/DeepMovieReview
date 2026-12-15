// A job budget that is derived, not typed — and that fails closed when a phase
// has no bound at all.
//
// The current file has one internal bound that can fire (the route budget) and
// one that cannot (the audit watchdog, 330 min against a 20/30 min cap). Every
// other phase of the job — install, build, newContext, teardown, upload — has no
// bound, so a hang there is attributed to "the audit" with no phase named.
//
// This models the whole job as phases with explicit shares of the cap, so that:
//   (a) every phase has a bound;
//   (b) the sum of the bounds fits the cap with room for the always() upload;
//   (c) a phase that has no measured history is refused rather than guessed.
//
// Measured inputs are taken from this repo's own comments and runs; nothing is
// invented. `unknown` is a first-class value: this model will not produce a
// budget for a phase nobody has measured.
//
//   node experiments/measurement-root-cause/phase-budget.mjs
//
import assert from "node:assert/strict";

/** What this repo has actually observed, with the source of each figure. */
const OBSERVED = {
  // 5-6 min for 3 engines x 2 widths x 5 routes (accessibility-audit.mjs comment).
  "contrast scan, 30 visits": { min: 5 * 60, max: 6 * 60, source: "audit's own comment: 5-6 min" },
  // Heavy routes average ~80 s per scan (same comment: 16-min sweeps / ~12 scans).
  "one heavy route (5 scans)": { min: 5 * 60, max: 8 * 60, source: "~80 s/scan x 5" },
  // axe scans 4 m 34 s on 3 engines in run 48194277376 (job duration 01:44:39->02:03:45 was iOS; axe passed).
  "axe pass, 3 engines": { min: 3 * 60, max: 5 * 60, source: "run 48194277376: axe lane passed in ~4-5 min" },
  // No figure exists for these in the repo. Named, not guessed.
  "npm ci": { min: null, max: null, source: "not measured in this repo" },
  "engine install (playwright-core --with-deps)": { min: null, max: null, source: "not measured in this repo" },
  "npm run build": { min: null, max: null, source: "not measured in this repo" },
  "evidence publish/upload": { min: null, max: null, source: "not measured in this repo" },
};

/**
 * Build a phase plan for a job cap. Refuses to invent a bound for a phase with
 * no observation; returns what it cannot budget instead of filling it in.
 */
export function planPhases({ capMinutes, phases, uploadReserveMinutes = 2 }) {
  const bounded = [], unbudgeted = [];
  for (const [name, { max }] of Object.entries(phases)) {
    if (max === null) unbudgeted.push(name);
    else bounded.push({ name, minutes: Math.ceil(max / 60) });
  }
  const used = bounded.reduce((n, p) => n + p.minutes, 0) + uploadReserveMinutes;
  return {
    capMinutes,
    phases: bounded,
    // The always() upload is the whole reason the watchdog exists; reserve it.
    uploadReserveMinutes,
    totalMinutes: used,
    fits: used <= capMinutes,
    headroomMinutes: capMinutes - used,
    // Phases this plan cannot bound, because nobody measured them.
    unbudgeted,
    // A plan is only complete when nothing is unbudgeted.
    complete: unbudgeted.length === 0,
  };
}

// The axe job: 20-minute cap, one process running all three engines.
// Its scan phase is the single 30-visit figure. Adding the narrower per-engine
// axe figure on top of it would double-count the same wall clock, which is how
// a budget model lies to itself.
const axe = planPhases({
  capMinutes: 20,
  uploadReserveMinutes: 2,
  phases: {
    "contrast scan, 30 visits": OBSERVED["contrast scan, 30 visits"],
  },
});

// The contrast lane: one engine per job, 30-minute cap.
const contrast = planPhases({
  capMinutes: 30,
  uploadReserveMinutes: 2,
  phases: {
    "one heavy route (5 scans)": OBSERVED["one heavy route (5 scans)"],
  },
});

// Now the same plans with the *unmeasured* phases added, to show that the model
// refuses rather than guesses. These are the phases that are currently unbounded.
const withSetup = planPhases({
  capMinutes: 20,
  uploadReserveMinutes: 2,
  phases: {
    "contrast scan, 30 visits": OBSERVED["contrast scan, 30 visits"],
    "npm ci": OBSERVED["npm ci"],
    "engine install (playwright-core --with-deps)": OBSERVED["engine install (playwright-core --with-deps)"],
    "npm run build": OBSERVED["npm run build"],
    "evidence publish/upload": OBSERVED["evidence publish/upload"],
  },
});

console.log(JSON.stringify({ "axe job (measured phases only)": axe, "contrast lane": contrast,
  "axe job including unmeasured phases": withSetup }, null, 2));

console.log(`
The honest result: this repo has measured its SCAN and nothing else.
  measured and within cap : ${axe.fits ? "yes" : "no"} (scan ${axe.totalMinutes} min of ${axe.capMinutes} min, ${axe.headroomMinutes} min headroom)
  unmeasured phases       : ${withSetup.unbudgeted.length} — ${withSetup.unbudgeted.join(", ")}

So the job's real risk is not the audit: on the audit's own history it needs
5-6 minutes of a 20-minute cap. The unbounded phases are setup, install, build
and upload, and no guard in the repo can name a hang there.

A derived budget therefore needs two inputs this repo does not yet have:
  1. measured duration of npm ci / engine install / build / upload, per job;
  2. the same figures available to the test that pins the budget.
Until then, any number — 180 s, 600 s, 330 min — is a guess with a comment.
`);

// Claims this model supports.
assert.equal(withSetup.complete, false, "a plan with unmeasured phases must not report itself complete");
assert.ok(withSetup.unbudgeted.length >= 4, "setup, install, build and upload are all unmeasured");
assert.equal(axe.fits, true, "the measured scan phase does fit the axe cap");
assert.ok(axe.headroomMinutes >= 5, "on its own history the scan leaves real headroom in the axe cap");
