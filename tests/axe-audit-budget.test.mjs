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
