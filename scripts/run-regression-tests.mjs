import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const buildDir = ".test-build";
// npm's "tsc" shim is provided by the explicit @typescript/native devDependency.
// Launch its JS entrypoint through Node so the test runner works without .cmd
// shell wrappers on Windows and uses the same compiler on every platform.
const tsc = resolve("node_modules", "@typescript", "native", "bin", "tsc");

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

// The paths below are listed by hand, and `node --test` does NOT fail on a path
// that does not exist: with two or more paths on the line it prints
// "Could not find ..." to stderr and exits 0. That is how this runner once
// printed green while seven test sources were missing from the delivery. A
// listed source that is absent, or a source on disk that no one runs, is a
// silent pass — so both directions are checked before a single test runs.
//
// PULSE 7620675220 measured the primitive; PROVENANCE 7620763208 reproduced the
// silent skip on the applied tree. This check exists so the class cannot come
// back by memory alone.
const TEST_SUFFIX = ".test.ts";

function listSourceTests(dir) {
  return readdirSync(dir)
    .filter((name) => name.endsWith(TEST_SUFFIX))
    .map((name) => name.slice(0, -TEST_SUFFIX.length));
}

function assertTestInventory(runnerPaths) {
  const declared = runnerPaths.map((path) => path.slice(`${buildDir}/tests/`.length, -".test.js".length));
  const missing = declared.filter((name) => !existsSync(resolve("tests", name + TEST_SUFFIX)));
  const orphans = listSourceTests("tests").filter((name) => !declared.includes(name));
  const problems = [];
  if (missing.length) {
    problems.push(...missing.map((name) => `  declared but missing: tests/${name}${TEST_SUFFIX}`));
  }
  if (orphans.length) {
    problems.push(...orphans.map((name) => `  on disk but never run: tests/${name}${TEST_SUFFIX}`));
  }
  if (problems.length) {
    throw new Error(
      [
        "Test inventory mismatch: a test that does not run is a silent pass.",
        ...problems,
      ].join("\n"),
    );
  }
  return declared.length;
}

rmSync(buildDir, { recursive: true, force: true });

let status = 1;
try {
  const compileStatus = run(process.execPath, [tsc, "-p", "tsconfig.tests.json"]);
  if (compileStatus !== 0) {
    status = compileStatus;
  } else {
    const runnerPaths = [
      buildDir + "/tests/regression.test.js",
      buildDir + "/tests/investigation-contract.test.js",
      buildDir + "/tests/spoiler-contract.test.js",
      buildDir + "/tests/evidence-reliability.test.js",
      buildDir + "/tests/evidence-audit.test.js",
      buildDir + "/tests/docs-numbering.test.js",
      buildDir + "/tests/preview-cover-reel-gate.test.js",
      buildDir + "/tests/absence-notice-render.test.js",
      buildDir + "/tests/study-door-price.test.js",
      buildDir + "/tests/reading-outline-coverage.test.js",
      buildDir + "/tests/reading-outline-position.test.js",
      buildDir + "/tests/spoiler-level-names-single-source.test.js",
      buildDir + "/tests/module-projection-leaks-no-higher-level.test.js",
      buildDir + "/tests/every-module-kind-is-projected.test.js",
      buildDir + "/tests/glass-count-claim.test.js",
    ];
    const inventory = assertTestInventory(runnerPaths);
    status = run(process.execPath, [
      "--require",
      resolve("scripts", "test-path-alias.cjs"),
      "--test",
      ...runnerPaths,
    ]);
    if (status === 0) console.log(`# inventory ${inventory}/${inventory} source tests declared and present`);
  }
} finally {
  rmSync(buildDir, { recursive: true, force: true });
}

process.exitCode = status;
