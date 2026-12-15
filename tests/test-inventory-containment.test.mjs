// A test file that exists but is never named by `npm test` is indistinguishable
// from a test that does not exist — except that it looks like protection.
//
// Measured on main c54249a: `tests/gitleaks-report.test.mjs` was present in the
// tree and absent from `package.json -> scripts.test`, so `node --test` never
// executed it. It is not stale: run in isolation it passes 3/3, and injecting a
// secret leak into its subject makes it fail 2/1. So the repo had a working gate
// against leaking secret values into CI logs, switched off, with a green
// `npm test`.
//
// This guard is deliberately about the relationship between the two files, not
// about a list, so it survives any future rewrite of the test script.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pkg = JSON.parse(readFileSync(`${root}/package.json`, "utf8"));

test("every test file in the tree is named by the npm test script", () => {
  const files = readdirSync(`${root}/tests`).filter(name => name.endsWith(".mjs"));
  const script = pkg.scripts?.test ?? "";
  const unrun = files.filter(name => !script.includes(`tests/${name}`));
  assert.deepEqual(unrun, [],
    `test file(s) exist but are never executed by \`npm test\`, so they protect nothing: ${unrun.join(", ")}`);
});

test("every test file named by the npm test script exists", () => {
  const files = new Set(readdirSync(`${root}/tests`).filter(name => name.endsWith(".mjs")));
  const script = pkg.scripts?.test ?? "";
  const named = [...script.matchAll(/tests\/([A-Za-z0-9_.-]+\.mjs)/g)].map(match => match[1]);
  assert.ok(named.length > 0, "the test script must name its files explicitly");
  const missing = named.filter(name => !files.has(name));
  assert.deepEqual(missing, [],
    `\`npm test\` names file(s) that are not in the tree, so it would fail or silently skip: ${missing.join(", ")}`);
});

test("the unrun-gate guard itself is exercised by npm test", () => {
  // If someone removes this file from the script, the first test above would
  // stop protecting anything — the guard has to include itself.
  const script = pkg.scripts?.test ?? "";
  assert.ok(script.includes("tests/test-inventory-containment.test.mjs"),
    "this guard must be listed in package.json -> scripts.test, or it is the defect it detects");
});
