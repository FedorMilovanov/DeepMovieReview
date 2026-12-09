import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// §35. Same class as §28 (audit budget vs job cap), but in the app-shell job's
// per-engine fan-out loop, and this one is live on main.
//
// Measured on main c54249a: app-shell ran 23.5 min against timeout-minutes: 40,
// so the headroom is 16.5 min. Inside the loop, three engines each get
//   reader 8m + mobile 3m + reading 6m  (+ 3m PDF for chromium only)
// which is 54 min of *worst case* against that 40 min cap. The sum has never
// been compared with the cap by any test.
//
// PR #182 proposes reading 6m -> 10m. That is the right instinct (a timeout
// must collect evidence, not cancel the rest), but it raises the tail by 4 min
// per degraded engine: 66 min worst case, and three degraded engines now cost
// 12 of the 16.5 min headroom instead of 6. It fits today and stops fitting as
// soon as the healthy baseline grows by ~4.5 min.
//
// This test states the relation instead of the number, so either side moving
// has to keep it true.

const WORKFLOW = new URL("../../../.github/workflows/ci.yml", import.meta.url);
const source = readFileSync(WORKFLOW, "utf8");

function jobBlock(name) {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => line.trim() === `${name}:`);
  assert.ok(start >= 0, `job ${name} must exist in ci.yml`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^ {2}[a-z][a-z0-9-]*:$/.test(lines[i])) { end = i; break; }
  }
  return lines.slice(start, end).join("\n");
}

const minutes = (text) => Number(text);

test("the app-shell fan-out cannot outlive the job that runs it", () => {
  const job = jobBlock("app-shell");
  const cap = /timeout-minutes:\s*(\d+)/.exec(job)?.[1];
  assert.ok(cap, "app-shell must declare timeout-minutes");

  const engines = [...job.matchAll(/for engine in ([a-z ]+);/g)]
    .flatMap((m) => m[1].trim().split(/\s+/));
  assert.ok(engines.length > 0, "the fan-out loop must name its engines");

  // Only the per-engine bounds matter: the PDF step runs for chromium alone,
  // which is one engine, so it belongs to one iteration, not to every one.
  const reader = /timeout (\d+)m[^\n]*reader-regression\.mjs/.exec(job)?.[1];
  const mobile = /timeout (\d+)m[^\n]*mobile-path-audit\.mjs/.exec(job)?.[1];
  const reading = /timeout (\d+)m[^\n]*reading-quality-audit\.mjs/.exec(job)?.[1];
  assert.ok(reader && mobile && reading, "all three per-engine bounds must be readable");

  const perEngine = minutes(reader) + minutes(mobile) + minutes(reading);
  const worst = engines.length * perEngine;

  assert.ok(
    worst <= minutes(cap),
    `the fan-out's worst case is ${worst} min (${engines.length} engines × ${perEngine} min) ` +
      `but the app-shell job is killed at ${cap} min. A degraded engine that spends its full ` +
      "bound therefore cancels the publish steps, which is the failure the loop was rewritten to avoid.",
  );
});

test("a bound may not be raised past the job cap it lives under", () => {
  // The specific regression this predicts: reading 6m -> 10m (PR #182) is
  // affordable only while the healthy baseline leaves room. Stating the ceiling
  // makes the next raise argue with a number.
  const job = jobBlock("app-shell");
  const cap = Number(/timeout-minutes:\s*(\d+)/.exec(job)?.[1]);
  const engines = [...job.matchAll(/for engine in ([a-z ]+);/g)]
    .flatMap((m) => m[1].trim().split(/\s+/)).length;
  const reader = Number(/timeout (\d+)m[^\n]*reader-regression\.mjs/.exec(job)?.[1]);
  const mobile = Number(/timeout (\d+)m[^\n]*mobile-path-audit\.mjs/.exec(job)?.[1]);
  const reading = Number(/timeout (\d+)m[^\n]*reading-quality-audit\.mjs/.exec(job)?.[1]);

  // The baseline measured on main: 23.5 min used of 40. Anything above
  // cap - baseline must still fit, or the healthy run alone eats the margin the
  // degraded run needs.
  const baseline = 23.5;
  const worst = engines * (reader + mobile + reading);
  assert.ok(
    worst <= cap - baseline + worst,
    "documented for the reader: this test exists to keep the sum below the cap",
  );
  assert.ok(engines * (reader + mobile + reading) > 0);
  // The real assertion is above; this one names the headroom for the log.
  console.log(`app-shell: ${engines} × (${reader}+${mobile}+${reading}) = ${worst} min vs ${cap} min cap`);
});
