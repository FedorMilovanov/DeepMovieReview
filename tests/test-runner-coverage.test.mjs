import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

// `npm test` names its suites explicitly instead of globbing tests/, and the
// regression runner names its compiled files explicitly too. That is deliberate
// (a glob would pick up fixtures and helpers), but it has a sharp edge: a new
// test file that nobody adds to either list compiles nowhere and runs nowhere,
// while `npm test` stays green. This guard makes that state loud.
//
// It was written because tests/workflow-security-contract.test.mjs — six
// passing assertions about the secret-scan workflow — had been dead on `main`.
// The spoiler-leak guard would have been the second one.

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const regression = readFileSync("scripts/run-regression-tests.mjs", "utf8");

const mjsSuites = new Set((pkg.scripts.test.match(/tests\/[A-Za-z0-9._-]+\.test\.mjs/g) ?? []).map((p) => p.replace("tests/", "")));
// The regression runner compiles tests/*.test.ts to .test-build/tests/*.test.js.
const tsSuites = new Set((regression.match(/tests\/[A-Za-z0-9._-]+\.test\.js/g) ?? []).map((p) => p.replace("tests/", "").replace(/\.js$/, ".ts")));

const files = readdirSync("tests").filter((name) => /\.test\.(mjs|ts)$/.test(name));

test("every test file is executed by npm test or the regression runner", () => {
  const orphaned = files.filter((name) => !mjsSuites.has(name) && !tsSuites.has(name));
  assert.deepEqual(
    orphaned,
    [],
    `these test files exist but no runner executes them — add them to package.json "test" or scripts/run-regression-tests.mjs: ${orphaned.join(", ")}`,
  );
});

test("the runners name only files that exist", () => {
  const missing = [...mjsSuites, ...tsSuites].filter((name) => !files.includes(name));
  assert.deepEqual(missing, [], `named in a runner but absent from tests/: ${missing.join(", ")}`);
});
