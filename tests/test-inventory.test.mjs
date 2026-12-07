import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// A test file nobody executes is a silent pass: `tests/workflow-security-contract.test.mjs`
// guarded the secret-scan workflow (read-only permissions, pinned action SHA, pinned
// image digest, a red scan naming its findings) from 4810b6d2 onward and was referenced
// by nothing — not `npm test`, not a workflow. Nothing would have failed if the
// workflow had been weakened. The lists below are derived from the directory, so a
// new test file cannot be added without a runner. A module executed by a workflow
// counts as executed: that is how PROVENANCE's branch runs the secret-scan contract.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const regression = readFileSync(join(root, "scripts/run-regression-tests.mjs"), "utf8");
const workflows = readdirSync(join(root, ".github/workflows"))
  .map(name => readFileSync(join(root, ".github/workflows", name), "utf8")).join("\n");
const checkedIn = readdirSync(join(root, "tests"));

test("every checked-in Node test module is executed by npm test or by a workflow", () => {
  const named = source => [...source.matchAll(/tests\/[\w.-]+\.test\.mjs/g)].map(match => match[0]);
  const executed = named(manifest.scripts.test);
  assert.equal(new Set(executed).size, executed.length, "npm test lists a test file twice");
  const byWorkflow = named(workflows);
  const expected = checkedIn.filter(name => name.endsWith(".test.mjs")).map(name => `tests/${name}`);
  const orphans = expected.filter(name => !executed.includes(name) && !byWorkflow.includes(name));
  assert.deepEqual(orphans, [], "every tests/*.test.mjs must be named in the npm test command or in a workflow");
  const unknown = [...new Set([...executed, ...byWorkflow])].filter(name => !expected.includes(name));
  assert.deepEqual(unknown, [], "a runner names a test module that is not checked in");
});

test("every compiled TypeScript test is executed by the regression runner", () => {
  const expected = checkedIn.filter(name => name.endsWith(".test.ts"));
  assert.ok(expected.length > 0);
  // The runner discovers the compiled tests/**/*.test.js instead of naming
  // them one by one. That is PROVENANCE's implementation, adopted verbatim so
  // both branches carry one runner; a hand-maintained list is what let a
  // compiled test become a silent green gate, and the inventory is now the
  // compiler's own output.
  assert.ok(regression.includes('readdirSync(resolve(buildDir, "tests"), { recursive: true })'),
    "the runner must discover compiled tests from the build directory");
  assert.ok(regression.includes('.filter((name) => name.endsWith(".test.js"))'),
    "the runner must run every compiled .test.js, including nested suites");
  assert.ok(regression.includes("...tests"), "the discovered tests must be handed to the test runner");
  assert.ok(regression.includes("No compiled regression tests found."), "an empty discovery must fail, not pass");
  assert.ok(!/buildDir \+ "\/tests\//.test(regression), "the runner must not go back to a hand-maintained list");
});

test("every checked-in Python test is discovered by a workflow", () => {
  const expected = checkedIn.filter(name => /^test_.*\.py$/.test(name));
  for (const name of expected) {
    assert.ok(workflows.includes(`-p '${name}'`), `${name} is never discovered`);
  }
});
