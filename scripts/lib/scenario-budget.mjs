/** Where an assistive-technology scenario spent its deadline (R47 / D55).
 *
 * The AT scenario has a fixed eight-minute wall. Its own speech ceilings can
 * exceed that wall on their own: `advanceUntil` moves up to 24 items at a 20 s
 * speech timeout each (480 s — the whole budget in one action), and the
 * VoiceOver rotor walk presses up to 30 times (600 s). When speech is slow the
 * wall therefore lands at an arbitrary later phase, and the deadline message
 * blames that phase rather than the consumer. Three hosted failures landed at
 * three different phases: bridge warm-up (R42), /making readiness (R44), and
 * "mobile scene supports row" (R47, run 46886256559).
 *
 * This module only reports. It never raises the deadline, shortens a scenario,
 * or relaxes an assertion.
 */

/** Fold checkpoint transitions into per-phase durations. */
export function recordPhase(timings, label, elapsedMs) {
  if (!label || !Number.isFinite(elapsedMs) || elapsedMs < 0) return timings;
  timings.push({ label, ms: Math.round(elapsedMs) });
  return timings;
}

/** A bounded digest naming the phases that actually consumed the wall.
 * Kept short on purpose: it shares one annotation with the failure message. */
export function deadlineDigest({ deadlineMs, elapsedMs, phases, limit = 5 }) {
  const recorded = Array.isArray(phases) ? phases.filter(p => Number.isFinite(p?.ms)) : [];
  const spent = Math.round(elapsedMs);
  const share = deadlineMs > 0 ? Math.round((spent / deadlineMs) * 100) : 0;
  const slowest = [...recorded].sort((a, b) => b.ms - a.ms).slice(0, limit);
  const lines = [
    `scenario budget: ${spent}ms of ${deadlineMs}ms (${share}%), ${recorded.length} phase(s) recorded`,
  ];
  if (slowest.length === 0) {
    lines.push("slowest phases: none recorded before the deadline");
  } else {
    lines.push("slowest phases: " + slowest
      .map(p => `${p.label} ${p.ms}ms (${deadlineMs > 0 ? Math.round((p.ms / deadlineMs) * 100) : 0}%)`)
      .join("; "));
  }
  const digest = lines.join("\n");
  // One annotation must still carry the original failure message around it.
  return digest.length <= 1200 ? digest : `${digest.slice(0, 1197)}…`;
}

/**
 * R52 / D63 — a queued job is not a running job.
 *
 * The Actions API fills `started_at` for a job that has never been picked up by
 * a runner, setting it equal to `created_at`. Reading `completed_at - started_at`
 * (or `now - started_at`) therefore reports a 49-minute "run" for a job with zero
 * steps that never executed. On dispatch run 46905120054 seven jobs sat unpicked
 * for 48.8 minutes while four others waited 14.5–35.1 minutes before pickup.
 *
 * This helper separates the two clocks and refuses to invent a run duration.
 * `pickedUp` is the discriminator; `runMs` is null until a runner actually took
 * the job, and `waitMs` keeps growing while it is queued.
 */
export function jobTiming(job, nowMs = Date.now()) {
  if (!job || typeof job !== "object") throw new TypeError("A job payload is required");
  const parse = (value) => {
    if (value === null || value === undefined) return null;
    const ms = Date.parse(value);
    if (!Number.isFinite(ms)) throw new TypeError(`Unparseable job timestamp: ${value}`);
    return ms;
  };
  const created = parse(job.created_at);
  if (created === null) throw new TypeError("job.created_at is required");
  const started = parse(job.started_at);
  const completed = parse(job.completed_at);
  const steps = Array.isArray(job.steps) ? job.steps.length : 0;
  // Equality with created_at is the API's placeholder, not a pickup.
  const pickedUp = started !== null && started !== created;
  const waitMs = Math.max(0, (pickedUp ? started : nowMs) - created);
  const runMs = pickedUp ? Math.max(0, (completed ?? nowMs) - started) : null;
  return {
    name: job.name ?? "",
    status: job.status ?? "",
    conclusion: job.conclusion ?? null,
    pickedUp,
    steps,
    waitMs,
    runMs,
  };
}
