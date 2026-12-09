// CONVERGENCE (bbad4e61) — causal test-execution inventory, mutation-verified.
//
// Provenance: first ported from arena/b6938c4d commit 2b4017ea (itself a
// restored check), then rebuilt after independent review: text-level
// `includes()` over runner/workflow blobs does not prove execution. The
// checker lives in scripts/lib/test-inventory.mjs and only counts a test as
// executed when an actual command names it in a place that runs.
//
// This module (1) checks the real tree and (2) feeds negative mutants to the
// pure evaluator: a name in a comment, a disabled step, a commented-out run
// line, an unreachable `false &&` command, an empty runner and a substring
// lookalike must each be reported as NOT executed.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import {
  evaluateTestInventory,
  parseRunnerSuites,
  parseWorkflowInvocations,
  parseNpmTestScript,
} from "../scripts/lib/test-inventory.mjs";

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const runnerText = readFileSync("scripts/run-regression-tests.mjs", "utf8");
const workflows = existsSync(".github/workflows")
  ? readdirSync(".github/workflows")
      .filter((n) => n.endsWith(".yml") || n.endsWith(".yaml"))
      .map((n) => readFileSync(`.github/workflows/${n}`, "utf8"))
  : [];
const testFiles = readdirSync("tests")
  .filter((n) => /\.test\.(mjs|ts)$/.test(n))
  .map((n) => `tests/${n}`);

function inventory(overrides = {}) {
  return evaluateTestInventory({
    testFiles,
    npmTestScript: manifest.scripts.test,
    runnerText,
    workflowTexts: workflows,
    ...overrides,
  });
}

test("every committed test module is executed by npm test, the regression runner or a workflow", () => {
  const { unexecuted, coverage } = inventory();
  assert.deepEqual(
    unexecuted,
    [],
    `these tests exist but no reachable command executes them: ${unexecuted.join(", ")} ` +
      `(coverage: ${JSON.stringify([...coverage])})`,
  );
});

test("every suite the regression runner registers has a source file", () => {
  const suites = parseRunnerSuites(runnerText);
  const missing = [...suites].filter(
    (s) =>
      !existsSync(`tests/${s}.test.ts`) &&
      !existsSync(`tests/${s}.test.mjs`) &&
      !existsSync(`tests/${s}.ts`),
  );
  assert.deepEqual(missing, [], "a registered path with no source looks covered while testing nothing");
});

// ---- negative mutants: mention ≠ execution --------------------------------

const MUTANT_FILE = "tests/mutant.test.mjs";

function mutantInventory({ npmTestScript = "node --test tests/other.test.mjs", runnerText = "", workflowTexts = [] } = {}) {
  return evaluateTestInventory({
    testFiles: [MUTANT_FILE, "tests/mutant.test.ts"],
    npmTestScript,
    runnerText,
    workflowTexts,
  });
}

test("mutant: the name only in a YAML comment is not executed", () => {
  const { unexecuted } = mutantInventory({
    workflowTexts: ["jobs:\n  x:\n    steps:\n      # run: node --test tests/mutant.test.mjs\n      - run: node --test tests/other.test.mjs\n"],
  });
  assert.ok(unexecuted.includes(MUTANT_FILE), "comment-only mention must not count");
});

test("mutant: the name only in a runner comment is not executed", () => {
  const suites = parseRunnerSuites('// buildDir + "/tests/mutant.test.js"\nconst x = 1;');
  assert.ok(!suites.has("mutant"), "JS comment registration must not count");
  const { unexecuted } = mutantInventory({
    runnerText: '// buildDir + "/tests/mutant.test.js"',
  });
  assert.ok(unexecuted.includes("tests/mutant.test.ts"));
});

test("mutant: a disabled step does not execute its run", () => {
  for (const iff of ["if: false", "if: ${{ false }}"]) {
    const { unexecuted } = mutantInventory({
      workflowTexts: [`jobs:\n  x:\n    steps:\n      - ${iff}\n        run: node --test tests/mutant.test.mjs\n`],
    });
    assert.ok(unexecuted.includes(MUTANT_FILE), `step with ${iff} must not count`);
  }
});

test("mutant: a commented-out run line does not execute", () => {
  const { unexecuted } = mutantInventory({
    workflowTexts: ["jobs:\n  x:\n    steps:\n      - name: off\n        # run: node --test tests/mutant.test.mjs\n        run: node scripts/noop.mjs\n"],
  });
  assert.ok(unexecuted.includes(MUTANT_FILE));
});

test("mutant: an unreachable false && command does not execute", () => {
  const { unexecuted } = mutantInventory({
    npmTestScript: "false && node --test tests/mutant.test.mjs",
  });
  assert.ok(unexecuted.includes(MUTANT_FILE), "short-circuited command must not count");
});

test("mutant: an empty runner executes no TypeScript suite", () => {
  const { unexecuted } = mutantInventory({ runnerText: "" });
  assert.ok(unexecuted.includes("tests/mutant.test.ts"));
});

test("mutant: a registration in a runner nobody invokes is not executed", () => {
  const { unexecuted } = mutantInventory({
    npmTestScript: "node --test tests/mutant.test.mjs", // no run-regression-tests.mjs
    runnerText: 'buildDir + "/tests/mutant.test.js";',
  });
  assert.ok(unexecuted.includes("tests/mutant.test.ts"), "runner registration needs a reachable runner");
});

test("mutant: a substring lookalike does not cover the real name", () => {
  // npm script runs tests/support.test.mjs; tests/port.test.mjs is only a
  // substring of it and must be flagged.
  const result = evaluateTestInventory({
    testFiles: ["tests/port.test.mjs"],
    npmTestScript: "node --test tests/support.test.mjs",
    runnerText: "",
    workflowTexts: [],
  });
  assert.deepEqual(result.unexecuted, ["tests/port.test.mjs"]);
  assert.ok(!parseNpmTestScript("node --test tests/support.test.mjs").invoked.has("tests/port.test.mjs"));
});

test("positive control: the mutants pass when the command really runs", () => {
  const { unexecuted, coverage } = mutantInventory({
    npmTestScript: "node --test tests/mutant.test.mjs && node scripts/run-regression-tests.mjs",
    runnerText: 'const r = ""; r + buildDir + "/tests/mutant.test.js";',
    workflowTexts: ["jobs:\n  x:\n    steps:\n      - run: node --test tests/mutant.test.mjs\n"],
  });
  assert.deepEqual(unexecuted, []);
  assert.ok(coverage.get(MUTANT_FILE).includes("npm-test"));
  assert.ok(coverage.get("tests/mutant.test.ts").includes("regression-runner"));
});

test("workflow parsing ignores disabled and commented runs on the real secret-scan file", () => {
  const text = workflows.find((w) => w.includes("Gitleaks full-history scan"));
  if (!text) return;
  const invoked = parseWorkflowInvocations(text);
  assert.ok(invoked.has("tests/workflow-security-contract.test.mjs"));
  assert.ok(invoked.has("tests/gitleaks-report.test.mjs"));
});
