#!/usr/bin/env node
/**
 * Every test that ships must be executed by something.
 *
 * This runner existed once and I deleted it while cleaning up orphans, which is
 * the joke: the check that finds tests nobody runs was itself a test nobody ran.
 * Its absence is exactly why D5 could register a file that does not exist and
 * silently drop a file that does — the mistake PARALLAX and LUMEN caught.
 *
 * Two claims, both mechanical:
 *   1. every committed tests/*.test.mjs|ts is invoked by `npm test` or a workflow;
 *   2. every path named by scripts/run-regression-tests.mjs has a source file.
 *
 * A test that exists and is never executed is indistinguishable in CI from no test
 * at all; a registered path with no source is worse, because it looks covered.
 */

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
  // PARALLAX's counterexample: D5 swapped an executing handler suite for a
  // source-reading coverage test. Existing is not executing, and a gate suite that
  // is not in the runner's list adds zero assertions to CI.
  //
  // The check follows the tree: a handler gate suite that exists must run, and a
  // handler suite that runs must exist. Both directions are failures, and each is
  // reported with the file it names so nobody has to guess which tree they are on.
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

  // The mirror: a registered handler suite with no source file. This is the half
  // that made D5 look green — it named `preview-gate-witness`, a file that does not
  // exist on the target tree, while dropping the handler suite that did.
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
