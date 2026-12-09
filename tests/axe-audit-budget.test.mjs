// The axe audit must bound its own waits, and the bound must explain a 3x run.
//
// Measured: CI run 48088536282 was killed at the job's 20-minute cap — "The job
// has exceeded the maximum execution time of 20m0s" — after five earlier runs of
// the same commit range completed the same job in 5-6 minutes (05:11, 06:34,
// 06:37, 05:24, 06:37 wall clock). The job cap killed it before the `if: always()`
// publish and upload steps, so the failure retained no evidence at all.
//
// The cause is arithmetic, not a mystery: every page.goto and networkidle wait
// inherited Playwright's DEFAULT_PLAYWRIGHT_TIMEOUT (30 s, read from
// playwright-core's TimeoutSettings). 3 engines x 2 widths x 5 routes = 30
// page-loads; 30 x 30 s = 15 minutes of possible stalls on top of the normal run.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const AUDIT = new URL("../scripts/accessibility-audit.mjs", import.meta.url);

test("no navigation or idle wait is left on Playwright's invisible default", () => {
  const source = readFileSync(AUDIT, "utf8");
  // The two waits that open every route must both be bounded.
  assert.match(source, /page\.goto\([^)]*timeout:/, "page.goto must pass an explicit timeout");
  assert.match(source, /waitForLoadState\("networkidle",\s*\{\s*timeout:/,
    "networkidle must pass an explicit timeout");
  // And a context-level default so anything added later is bounded too.
  assert.match(source, /setDefaultNavigationTimeout\(/, "the context must carry a navigation default");
  assert.match(source, /setDefaultTimeout\(/, "the context must carry an idle default");
});

test("the bounds are faster than the default they replace", () => {
  const source = readFileSync(AUDIT, "utf8");
  const idle = Number(/const IDLE_TIMEOUT_MS = (\d+);/.exec(source)[1]);
  const navigation = Number(/const NAVIGATION_TIMEOUT_MS = (\d+);/.exec(source)[1]);
  const contextBudget = Number(/const CONTEXT_BUDGET_MS = (\d+);/.exec(source)[1]);
  // Playwright's DEFAULT_PLAYWRIGHT_TIMEOUT, read from the installed package.
  assert.equal(idle < 30000, true, `idle ${idle} ms must be quicker than the 30 s default`);
  assert.ok(navigation < 30000, `navigation ${navigation} ms must be quicker than the 30 s default it replaces`);
  // The pathological worst case must now fit the job cap with room to publish.
  const worstCaseMinutes = (30 * idle + 30 * navigation) / 60000;
  assert.ok(worstCaseMinutes < 20, `30 page-loads could still burn ${worstCaseMinutes} min`);
  assert.ok(contextBudget < 20 * 60000, "a single context must not be able to consume the job");
});

test("Playwright's own default is what the old code inherited", () => {
  // If Playwright ever changes this, the arithmetic above changes with it and
  // this test should be the place that says so.
  const bundle = readFileSync(new URL("../node_modules/playwright-core/lib/coreBundle.js", import.meta.url), "utf8");
  const match = /DEFAULT_PLAYWRIGHT_TIMEOUT = ([0-9.e]+)/.exec(bundle);
  assert.ok(match, "the default must be findable in the installed package");
  assert.equal(Number(match[1]), 30000);
});

test("the audit's assumed cap matches the workflow's declared cap", () => {
  // #182 raised both jobs from 20/30 to 40 minutes and this file kept deriving a
  // watchdog from 17/27. Nothing failed, because no assertion crossed that
  // boundary: the nearest one only checked that the reserve was positive. The
  // consequence would have been silent - the audit exiting non-zero at 17
  // minutes inside a 40-minute job, i.e. "the audit hung" for a healthy run with
  // 23 minutes left.
  //
  // This reads the cap from ci.yml for each job that runs this file and compares
  // it with the assumption compiled into the script, so the next cap change
  // without the matching change fails here instead of shrinking the watchdog.
  const source = readFileSync(AUDIT, "utf8");
  const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  const declared = jobName => {
    const index = workflow.indexOf(`  ${jobName}:`);
    assert.ok(index !== -1, `job ${jobName} must exist in ci.yml`);
    const block = workflow.slice(index, index + 2000);
    const match = /^ {4}timeout-minutes:\s*(\d+)/m.exec(block);
    assert.ok(match, `job ${jobName} must declare timeout-minutes`);
    return Number(match[1]);
  };
  const assumed = /const JOB_CAP_MINUTES = Number\(process\.env\.A11Y_JOB_CAP_MINUTES \?\? \(RENDERED \? (\d+) : (\d+)\)\)/.exec(source);
  assert.ok(assumed, "the script must state its assumed caps in one place");
  const contrastAssumed = Number(assumed[1]);
  const axeAssumed = Number(assumed[2]);
  assert.equal(axeAssumed, declared("accessibility-axe"),
    `the axe job declares a ${declared("accessibility-axe")} min cap but the audit assumes ${axeAssumed}`);
  assert.equal(contrastAssumed, declared("rendered-contrast"),
    `the contrast job declares a ${declared("rendered-contrast")} min cap but the audit assumes ${contrastAssumed}`);
  // And the reserve must leave the watchdog strictly inside the cap.
  const reserve = Number(/const PUBLISH_RESERVE_MINUTES = (\d+);/.exec(source)[1]);
  assert.ok(axeAssumed - reserve > 0, "the axe watchdog must fire before the job cap");
  assert.ok(contrastAssumed - reserve > 0, "the contrast watchdog must fire before the job cap");
});

test("a hung audit still writes evidence and exits non-zero", () => {
  // CI 48088536282 and 48098158248 both hit the job's 20-minute cap, which killed
  // the `if: always()` publish and upload steps — the audit retained nothing.
  // Bounding navigation (0bb15ff) did not stop it, because page.evaluate ignores
  // setDefaultTimeout. The watchdog is the guarantee that a hang produces a
  // named route and a summary.json instead of silence.
  const source = readFileSync(AUDIT, "utf8");
  assert.match(source, /const AUDIT_BUDGET_MS = Number\(process\.env\.A11Y_BUDGET_MS/, "the budget must be overridable for this test");
  assert.match(source, /process\.exit\(1\)/, "hitting the budget is a failure, never a pass");
  assert.match(source, /writeEvidence\(\)/, "the budget path must write what it collected");
  // The unref'd-timer failure mode is specific and was measured twice in this
  // repo (native-safari settle, now here): an unref'd watchdog lets the process
  // die on unsettled top-level await with no evidence at all.
  assert.doesNotMatch(source, /watchdog\.unref/, "an unref'd watchdog cannot outlive a hung await");
  assert.match(source, /currentTarget = `\$\{width\}px \$\{route\}`/, "the watchdog must be able to name the route in flight");
});

test("the watchdog is cleared on the clean path so it cannot delay a success", () => {
  const source = readFileSync(AUDIT, "utf8");
  assert.match(source, /clearTimeout\(watchdog\)/, "a finished audit must not wait for its watchdog");
});

test("a single hung route is bounded, so the audit continues instead of dying", () => {
  // Measured on 48136086616 and 48123150060: the hang is on
  // `/films/the-truman-show/making` at 390px, in BOTH webkit and chromium. /making
  // is the one route that runs the 390px menu block, where waitForFunction waits
  // for a frame a busy page may never deliver — and waitForFunction, like
  // page.evaluate, ignores setDefaultTimeout.
  const source = readFileSync(AUDIT, "utf8");
  assert.match(source, /const ROUTE_BUDGET_MS = Number\(process\.env\.A11Y_ROUTE_BUDGET_MS/, "the route budget must be overridable");
  assert.match(source, /withRouteBudget\(`\$\{id\} \$\{route\}`/, "each route must be bounded by name");
  assert.match(source, /\}, routeBudgetMs\(\)\);/, "the route budget must be applied to the route body");
  // The per-route catch already exists; a bounded route therefore reports a
  // failure and continues rather than aborting the whole auditor.
  assert.match(source, /catch \(error\) \{\s*\n\s*failure\(`\$\{id\} \$\{route\}/,
    "a bounded route must record a failure on that route");
});

test("the route budget cannot itself overrun the audit budget", () => {
  // The previous version compared two constants from this same file
  // (`route * 30 < audit`), which is an identity rather than a safety property:
  // it holds for any pair where one exceeds the other, including pairs where
  // neither can ever fire. That is exactly how 600 s x 30 routes = 300 min
  // survived next to a 20-minute job cap. The property has to cross the file
  // boundary, so the cap is read from the workflow.
  const source = readFileSync(AUDIT, "utf8");
  const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

  // The watchdog must be derived from the job cap, not typed in.
  assert.match(source, /const AUDIT_BUDGET_MS = Number\(process\.env\.A11Y_BUDGET_MS \?\? \(JOB_CAP_MINUTES - PUBLISH_RESERVE_MINUTES\) \* 60 \* 1000\)/,
    "the audit budget must be derived from the job cap minus the publish reserve");
  assert.match(source, /const JOB_CAP_MINUTES = Number\(process\.env\.A11Y_JOB_CAP_MINUTES \?\?/,
    "the job cap must be overridable so the workflow and the audit cannot disagree silently");

  // Every job that runs this file must leave room for the publish step.
  const caps = [...workflow.matchAll(/timeout-minutes:\s*(\d+)/g)].map(m => Number(m[1]));
  assert.ok(caps.length > 0, "the workflow must declare job caps");
  const smallestCap = Math.min(...caps.filter(c => c >= 10));
  const reserve = Number(/const PUBLISH_RESERVE_MINUTES = (\d+);/.exec(source)[1]);
  assert.ok(reserve > 0, "a publish reserve is required or the watchdog cannot preserve evidence");
  assert.ok(smallestCap - reserve > 0,
    `the smallest ${smallestCap}-minute cap leaves nothing after a ${reserve}-minute publish reserve`);

  // The route bound may not be an average again. `pool / visits` is a
  // pigeonhole: the sum of ceilings then equals the pool exactly, so the bound
  // IS the matrix average, and every healthy-but-slow visit is cut. That is what
  // run 48217294843 recorded (two healthy firefox visits over a 34 s mean).
  assert.doesNotMatch(source, /AUDIT_BUDGET_MS \/ ROUTE_VISITS/,
    "the route budget must not be the matrix average: a slow healthy visit is not a hang");
  // The pool is owned by the watchdog, and each route is clipped to what is
  // left of it, so the sum cannot exceed the pool regardless of the hang budget.
  assert.match(source, /clipRouteBudget\(\{/, "each route must be clipped to the remaining pool");
  assert.match(source, /poolMs: AUDIT_BUDGET_MS/, "the clip must be against the watchdog, not the job cap");
  assert.doesNotMatch(source, /A11Y_ROUTE_BUDGET_MS \?\? 600000/,
    "the route budget must not be a typed-in constant again");
});
