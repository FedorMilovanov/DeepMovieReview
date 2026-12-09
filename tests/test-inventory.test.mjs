// CONVERGENCE (bbad4e61) — port of tests/test-inventory.test.mjs from
// arena/b6938c4d-deepmoviereview commit 2b4017ea (author: candidate generation 1),
// which itself restored a check deleted during an earlier cleanup. That branch's
// copy is not in main, not in the integration trunk (arena/79915da1), and not in
// any open PR head — an integration loss this commit closes on the main line.
//
// Every test that ships must be executed by something. On main@6edf0d4 the npm
// test script silently skipped tests/gitleaks-report.test.mjs and
// tests/workflow-security-contract.test.mjs (both security contracts). This
// module makes that class of drift a hard failure.
//
// Claims, both mechanical:
//   1. every committed tests/*.test.mjs|ts is invoked by `npm test` or a workflow;
//   2. every path named by scripts/run-regression-tests.mjs has a source file.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { basename } from "node:path";

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const testScript = manifest.scripts.test;
const runner = readFileSync("scripts/run-regression-tests.mjs", "utf8");

function workflowText() {
  const dir = ".github/workflows";
  if (!existsSync(dir)) return "";
  return readdirSync(dir)
    .filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))
    .map((name) => readFileSync(`${dir}/${name}`, "utf8"))
    .join("\n");
}

/** Compiled suites the regression runner is supposed to execute. */
function registeredSuites() {
  return [...runner.matchAll(/buildDir \+ "\/tests\/([A-Za-z0-9._-]+)\.js"/g)].map((m) => m[1]);
}

test("every committed test module is invoked by npm test or a workflow", () => {
  const workflows = workflowText();
  const modules = readdirSync("tests").filter((name) => /\.test\.(mjs|ts)$/.test(name));
  assert.ok(modules.length > 0, "the tests directory must not be empty");

  const orphans = [];
  for (const testModule of modules) {
    const namedInScript = testScript.includes(testModule);
    const namedInRunner = runner.includes(testModule.replace(/\.ts$/, ""));
    const namedInWorkflow = workflows.includes(testModule);
    if (!namedInScript && !namedInRunner && !namedInWorkflow) orphans.push(testModule);
  }
  assert.deepEqual(orphans, [], "these tests exist but nothing executes them");
});

test("every path the regression runner registers has a source file", () => {
  const missing = [];
  for (const suite of registeredSuites()) {
    // The runner compiles tests/*.test.ts into .test-build/tests/*.test.js.
    const candidates = [`tests/${suite}.ts`, `tests/${suite}.mjs`, `tests/${suite}.js`];
    if (!candidates.some((path) => existsSync(path))) missing.push(suite);
  }
  assert.deepEqual(
    missing,
    [],
    "a registered path with no source looks covered while testing nothing",
  );
});

test("a suite that calls a route handler is registered, not merely present", () => {
  // Counterexample this guards against (arena/b6938c4d, D5): a patch swapped an
  // executing handler suite for a source-reading coverage test and registered a
  // file that did not exist on the target tree. Existing is not executing.
  const handlerSuites = readdirSync("tests")
    .filter((name) => /-gate\.test\.(mjs|ts)$/.test(name))
    .map((name) => name.replace(/\.(mjs|ts)$/, ""));

  const unregistered = handlerSuites.filter((suite) => {
    if (testScript.includes(`${suite}.`)) return false;
    if (runner.includes(suite)) return false;
    return !workflowText().includes(suite);
  });
  assert.deepEqual(
    unregistered.map((suite) => basename(suite)),
    [],
    "a gate suite that runs nowhere is decoration",
  );

  const registeredHandlerSuites = registeredSuites().filter((suite) => /-gate\.test$/.test(suite));
  const missingSources = registeredHandlerSuites.filter(
    (suite) => !existsSync(`tests/${suite}.ts`) && !existsSync(`tests/${suite}.mjs`),
  );
  assert.deepEqual(
    missingSources,
    [],
    "these handler suites are registered but their source file is not on this tree",
  );
});
