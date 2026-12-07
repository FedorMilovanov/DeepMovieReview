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
// new test file cannot be added without a runner.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const regression = readFileSync(join(root, "scripts/run-regression-tests.mjs"), "utf8");
const workflows = readdirSync(join(root, ".github/workflows"))
  .map(name => readFileSync(join(root, ".github/workflows", name), "utf8")).join("\n");
const checkedIn = readdirSync(join(root, "tests"));

test("every checked-in Node test module is executed by npm test", () => {
  const executed = [...manifest.scripts.test.matchAll(/tests\/[\w.-]+\.test\.mjs/g)].map(match => match[0]);
  assert.equal(new Set(executed).size, executed.length, "npm test lists a test file twice");
  const expected = checkedIn.filter(name => name.endsWith(".test.mjs")).map(name => `tests/${name}`).sort();
  assert.deepEqual([...executed].sort(), expected,
    "every tests/*.test.mjs must be named in the npm test command, and nothing else");
});

test("every checked-in TypeScript test is compiled and run by the regression runner", () => {
  const expected = checkedIn.filter(name => name.endsWith(".test.ts")).map(name => `tests/${name.replace(/\.ts$/, ".js")}`);
  assert.ok(expected.length > 0);
  for (const name of expected) {
    // The runner names them as `buildDir + "/tests/<name>.test.js"`, so match the path.
    assert.ok(regression.includes(`/${name}"`), `${name} is compiled but never executed`);
  }
});

test("every checked-in Python test is discovered by a workflow", () => {
  const expected = checkedIn.filter(name => /^test_.*\.py$/.test(name));
  for (const name of expected) {
    assert.ok(workflows.includes(`-p '${name}'`), `${name} is never discovered`);
  }
});
