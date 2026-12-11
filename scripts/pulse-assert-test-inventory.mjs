#!/usr/bin/env node
// PULSE guard: every test file the gates claim to run must exist.
//
// Why: `node --test a.test.mjs missing.test.mjs` exits 0 and prints only
// "Could not find 'missing.test.mjs'" on stderr (Node 22, verified). A test
// deleted, renamed, or never delivered therefore vanishes from the gate with a
// green result — exactly the delivery defect LOGOS hit in W13 (#152
// #7620623193: 8 dangling paths in package.json, `node --test` exit 0).
// Only a lone missing path makes Node exit 1.
//
// Checks (read-only, no app code touched):
//   1. every `tests/…` / `docs/…` path token inside `node --test` invocations
//      in package.json scripts exists;
//   2. every `tests/*.test.ts` compiled by scripts/run-regression-tests.mjs
//      (listed as `buildDir + "/tests/<name>.test.js"`) exists as `.ts` source;
//   3. every `tests/*.test.ts` on disk is listed in run-regression-tests.mjs
//      (a TypeScript test that compiles but is never executed is a silent pass,
//      as the script's own comment says).
// Exit 1 with a list on any miss. usage: node scripts/pulse-assert-test-inventory.mjs [repoRoot]
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] || process.cwd());
const problems = [];

// 1. package.json scripts
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
for (const [name, cmd] of Object.entries(pkg.scripts || {})) {
  for (const segment of String(cmd).split(/&&|\|\||;/)) {
    if (!/\bnode\s+(?:[^\s]+\s+)*--test\b/.test(segment)) continue;
    for (const token of segment.split(/\s+/)) {
      if (!/^(tests|docs|scripts)\/.+\.(mjs|cjs|js|ts)$/.test(token)) continue;
      if (!existsSync(join(root, token))) problems.push(`package.json scripts.${name}: missing ${token}`);
    }
  }
}

// 2 + 3. run-regression-tests.mjs vs tests/*.test.ts
const runnerPath = join(root, "scripts", "run-regression-tests.mjs");
if (existsSync(runnerPath)) {
  const runner = readFileSync(runnerPath, "utf8");
  const listed = new Set([...runner.matchAll(/"\/tests\/([^"]+)\.test\.js"/g)].map((m) => `${m[1]}.test.ts`));
  for (const name of listed) {
    if (!existsSync(join(root, "tests", name))) problems.push(`run-regression-tests.mjs lists tests/${name} which does not exist`);
  }
  const onDisk = readdirSync(join(root, "tests")).filter((f) => f.endsWith(".test.ts"));
  for (const f of onDisk) {
    if (!listed.has(f)) problems.push(`tests/${f} exists but run-regression-tests.mjs never executes it (silent pass)`);
  }
} else {
  problems.push("scripts/run-regression-tests.mjs not found");
}

if (problems.length) {
  console.error("test inventory assertion: FAIL");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log("test inventory assertion: PASS — every test path the gates name exists and every tests/*.test.ts is executed");
