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
