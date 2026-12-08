// Reproduce the security and lockfile contracts at the exact integration snapshots
// recorded in docs/audits/integration-witness-29801db3.md. This is an audit witness,
// not a release gate or a merge/resolution tool.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const refs = {
  main: "6edf0d4a2052202238e9779010a1452893c24b39",
  candidate: "34daf42a174e0e5bccaf9e90be41262a026207b6",
  axiomInitial: "85959ef62961147756540c9d1a037d14485e2c35",
  axiomCurrent: "ec897393c02fbe7a9ce1a42fb2a2de7835130e3f",
};
const conflicted = [
  ".github/workflows/secret-scan.yml",
  ".gitleaks.toml",
  "tests/lint-toolchain.test.mjs",
  "tests/workflow-security-contract.test.mjs",
].sort();
const securityFiles = [
  ".gitleaks.toml",
  ".github/workflows/secret-scan.yml",
  "scripts/summarize-gitleaks-report.mjs",
  "tests/gitleaks-report.test.mjs",
  "tests/workflow-security-contract.test.mjs",
];
const tests = [
  "tests/workflow-security-contract.test.mjs",
  "tests/gitleaks-report.test.mjs",
];
const temp = mkdtempSync(join(tmpdir(), "dmr-security-reconcile-"));

function git(args) {
  return execFileSync("git", args, {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
}

function blob(ref, path) {
  return git(["show", `${ref}:${path}`]);
}

function snapshot(ref, paths, directory) {
  for (const path of paths) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, blob(ref, path));
  }
}

function runNode(directory, args) {
  const result = spawnSync(process.execPath, args, {
    cwd: directory,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  assert.equal(result.error, undefined, result.error?.message);
  return { status: result.status, output: `${result.stdout}\n${result.stderr}` };
}

function passedCount(output) {
  const match = output.match(/^# pass (\d+)$/m);
  assert.ok(match, `Node did not print a TAP pass count:\n${output}`);
  return Number(match[1]);
}

function failures(output) {
  return [...output.matchAll(/^not ok \d+ - (.+)$/gm)].map(match => match[1]);
}

function jsonBlob(ref, path) {
  return JSON.parse(blob(ref, path));
}

function dependencyMismatches(manifest, lock) {
  const root = lock.packages?.[""];
  assert.ok(root, "package-lock.json must contain the root package entry");
  const sections = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];
  const mismatches = [];
  for (const section of sections) {
    const wanted = manifest[section] ?? {};
    const locked = root[section] ?? {};
    const names = new Set([...Object.keys(wanted), ...Object.keys(locked)]);
    for (const name of names) {
      if (wanted[name] !== locked[name]) {
        mismatches.push({ section, name, manifest: wanted[name] ?? null, lock: locked[name] ?? null });
      }
    }
  }
  return mismatches.sort((a, b) => `${a.section}/${a.name}`.localeCompare(`${b.section}/${b.name}`));
}

function packageAt(ref) {
  return jsonBlob(ref, "package.json");
}

function lockAt(ref) {
  return jsonBlob(ref, "package-lock.json");
}

function hasTestInvocation(packageJson, name) {
  return packageJson.scripts.test.split(/\s+/).includes(`tests/${name}.test.mjs`);
}

function rootFromPair(manifest, lock, label) {
  const mismatches = dependencyMismatches(manifest, lock);
  assert.deepEqual(mismatches, [], `${label} package.json and package-lock.json disagree`);
}

function runContractOnly(directory) {
  return runNode(directory, [
    "--test",
    "--test-name-pattern=Gitleaks extends default rules",
    "tests/workflow-security-contract.test.mjs",
  ]);
}

try {
  // Recreate Git's *unresolved* direct merge. Exit 1 is expected: this is evidence
  // of the conflict boundary, not an attempt to update the checkout or a ref.
  const merge = spawnSync("git", [
    "merge-tree", "--write-tree", "--messages", refs.main, refs.candidate,
  ], { cwd: repo, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  assert.equal(merge.error, undefined, merge.error?.message);
  assert.equal(merge.status, 1, `expected the known four-file merge conflict:\n${merge.stdout}\n${merge.stderr}`);
  const tree = merge.stdout.split(/\r?\n/, 1)[0];
  assert.match(tree, /^[0-9a-f]{40}$/, "merge-tree did not return a tree object");
  const stages = [...merge.stdout.matchAll(/^\d{6} [0-9a-f]{40} [123]\t(.+)$/gm)].map(match => match[1]);
  const conflictPaths = [...new Set(stages)].sort();
  assert.deepEqual(conflictPaths, conflicted, "direct-merge conflict set changed");

  // The nonconflicting auto-merge preserves the #160 manifest/lock contract and
  // its two explicit guards. Do not infer that the unresolved tree is releasable.
  const mainPackage = packageAt(refs.main);
  const candidatePackage = packageAt(refs.candidate);
  const axiomInitialPackage = packageAt(refs.axiomInitial);
  const axiomCurrentPackage = packageAt(refs.axiomCurrent);
  const mainLock = lockAt(refs.main);
  const candidateLock = lockAt(refs.candidate);
  const axiomInitialLock = lockAt(refs.axiomInitial);
  const axiomCurrentLock = lockAt(refs.axiomCurrent);
  const autoPackage = jsonBlob(tree, "package.json");
  const autoLock = jsonBlob(tree, "package-lock.json");
  rootFromPair(mainPackage, mainLock, "main");
  rootFromPair(candidatePackage, candidateLock, "#160");
  rootFromPair(autoPackage, autoLock, "automatic direct merge");
  rootFromPair(axiomCurrentPackage, axiomCurrentLock, "current AXIOM ec897393");

  for (const name of ["lock-libc", "brand-name"]) {
    assert.ok(hasTestInvocation(candidatePackage, name), `#160 stopped invoking ${name}`);
    assert.ok(hasTestInvocation(autoPackage, name), `automatic merge dropped ${name}`);
    assert.ok(!hasTestInvocation(axiomInitialPackage, name), `expected 85959ef to omit ${name}`);
    assert.ok(hasTestInvocation(axiomCurrentPackage, name), `ec897393 did not restore ${name}`);
    const path = `tests/${name}.test.mjs`;
    assert.equal(blob(refs.candidate, path), blob(refs.axiomCurrent, path), `${path} differs from #160 at ec897393`);
  }

  const initialMismatches = dependencyMismatches(axiomInitialPackage, axiomInitialLock);
  const expectedMismatch = [
    { section: "dependencies", name: "motion", manifest: "14.9.0", lock: "14.9.1" },
    { section: "devDependencies", name: "@next/eslint-plugin-next", manifest: "16.4.3", lock: "16.4.5" },
    { section: "devDependencies", name: "typescript-eslint", manifest: "8.72.2", lock: "8.72.1" },
    { section: "devDependencies", name: "esbuild", manifest: null, lock: "0.25.10" },
  ].sort((a, b) => `${a.section}/${a.name}`.localeCompare(`${b.section}/${b.name}`));
  assert.deepEqual(initialMismatches, expectedMismatch, "historical 85959ef manifest/lock drift changed");

  const currentDependencies = { ...axiomCurrentPackage.dependencies, ...axiomCurrentPackage.devDependencies };
  assert.equal(currentDependencies.esbuild, undefined, "ec897393 unexpectedly declares esbuild");
  assert.equal(axiomCurrentLock.packages["node_modules/esbuild"], undefined,
    "ec897393 unexpectedly locks esbuild");
  assert.match(blob(refs.axiomCurrent, "scripts/loop-src-regression.mjs"),
    /import\s+\{\s*build\s*\}\s+from\s+["']esbuild["']/,
    "the loop regression harness no longer imports esbuild");
  assert.match(blob(refs.axiomCurrent, ".github/workflows/study-evidence.yml"),
    /node scripts\/loop-src-regression\.mjs/,
    "the study-evidence workflow no longer invokes the loop regression harness");

  // Exercise exact source snapshots in temporary directories. Main's six-area
  // workflow contract plus three diagnostic tests pass. Current AXIOM's own
  // reduced contract passes its workflow, while main's contract still rejects it.
  const mainDir = join(temp, "main");
  const axiomDir = join(temp, "axiom");
  snapshot(refs.main, securityFiles, mainDir);
  snapshot(refs.axiomCurrent, securityFiles, axiomDir);
  const mainRun = runNode(mainDir, ["--test", ...tests]);
  assert.equal(mainRun.status, 0, `main security contracts failed:\n${mainRun.output}`);
  assert.equal(passedCount(mainRun.output), 9);
  const axiomOwnRun = runNode(axiomDir, ["--test", "tests/workflow-security-contract.test.mjs"]);
  assert.equal(axiomOwnRun.status, 0, `AXIOM's own contract failed:\n${axiomOwnRun.output}`);
  assert.equal(passedCount(axiomOwnRun.output), 6);
  writeFileSync(join(axiomDir, "tests/workflow-security-contract.test.mjs"),
    blob(refs.main, "tests/workflow-security-contract.test.mjs"));
  const mainAgainstAxiom = runNode(axiomDir, ["--test", "tests/workflow-security-contract.test.mjs"]);
  const expectedContractFailures = [
    "full-history scan runs on main PRs, pushes, schedule and manual dispatch",
    "Gitleaks extends default rules and scopes its false-positive suppression narrowly",
    "failed scans publish only bounded, sanitized diagnostic metadata",
  ];
  assert.equal(mainAgainstAxiom.status, 1, `main contract unexpectedly accepted AXIOM:\n${mainAgainstAxiom.output}`);
  assert.deepEqual(failures(mainAgainstAxiom.output), expectedContractFailures);

  // Two negative controls: remove only the commit pin, then widen only the path.
  // The same accepted main test must reject each relaxation independently.
  const mainConfig = blob(refs.main, ".gitleaks.toml");
  const commitLine = 'commits = ["6b48feafe45628957424826bc30892f76b3abfb3"]\n';
  const exactPath = String.raw`paths = ['''^\.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit\.json$''']`;
  const widerPath = String.raw`paths = ['''\.capture/gm-02/.*/occurrence-audit\.json$''']`;
  assert.ok(mainConfig.includes(commitLine), "main's exact commit pin is missing");
  assert.ok(mainConfig.includes(exactPath), "main's exact occurrence path is missing");
  assert.ok(blob(refs.axiomCurrent, ".gitleaks.toml").includes(widerPath), "current AXIOM path witness changed");

  const relaxedCases = [
    ["commit-unpinned", mainConfig.replace(commitLine, "")],
    ["path-widened", mainConfig.replace(exactPath, widerPath)],
  ];
  for (const [name, config] of relaxedCases) {
    const directory = join(temp, name);
    snapshot(refs.main, securityFiles, directory);
    writeFileSync(join(directory, ".gitleaks.toml"), config);
    const result = runContractOnly(directory);
    assert.equal(result.status, 1, `${name} unexpectedly passed:\n${result.output}`);
    assert.deepEqual(failures(result.output), [
      "Gitleaks extends default rules and scopes its false-positive suppression narrowly",
    ]);
  }

  // Run the actual candidate libc guard on ec897393's current lock; then remove
  // one expected field in a temp copy and require the guard to name that binding.
  const libcDirectory = join(temp, "libc");
  mkdirSync(join(libcDirectory, "tests"), { recursive: true });
  writeFileSync(join(libcDirectory, "tests/lock-libc.test.mjs"),
    blob(refs.candidate, "tests/lock-libc.test.mjs"));
  const libcLock = structuredClone(axiomCurrentLock);
  writeFileSync(join(libcDirectory, "package-lock.json"), JSON.stringify(libcLock));
  const libcPositive = runNode(libcDirectory, ["--test", "tests/lock-libc.test.mjs"]);
  assert.equal(libcPositive.status, 0, `current libc guard failed:\n${libcPositive.output}`);
  assert.equal(passedCount(libcPositive.output), 3);
  const binding = "node_modules/@next/swc-linux-x64-gnu";
  assert.deepEqual(libcLock.packages[binding]?.libc, ["glibc"]);
  delete libcLock.packages[binding].libc;
  writeFileSync(join(libcDirectory, "package-lock.json"), JSON.stringify(libcLock));
  const libcNegative = runNode(libcDirectory, ["--test", "tests/lock-libc.test.mjs"]);
  assert.equal(libcNegative.status, 1, `libc-field mutation unexpectedly passed:\n${libcNegative.output}`);
  assert.match(libcNegative.output, /@next\/swc-linux-x64-gnu/);

  if (process.argv.includes("--npm-ci-dry-run")) {
    const npmCache = join(temp, "npm-cache");
    mkdirSync(npmCache, { recursive: true });
    const npmCheck = (name, manifest, lock) => {
      const directory = join(temp, `npm-${name}`);
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, "package.json"), JSON.stringify(manifest));
      writeFileSync(join(directory, "package-lock.json"), JSON.stringify(lock));
      const result = spawnSync("npm", ["ci", "--dry-run", "--ignore-scripts", "--no-audit", "--no-fund"], {
        cwd: directory,
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
        timeout: 120_000,
        env: {
          ...process.env,
          npm_config_cache: npmCache,
          npm_config_registry: "https://registry.npmjs.org",
        },
      });
      assert.equal(result.error, undefined, result.error?.message);
      assert.equal(existsSync(join(directory, "node_modules")), false, `${name} dry-run created node_modules`);
      return { status: result.status, output: `${result.stdout ?? ""}\n${result.stderr ?? ""}` };
    };
    const initialNpm = npmCheck("axiom-859", axiomInitialPackage, axiomInitialLock);
    assert.equal(initialNpm.status, 1, `npm ci unexpectedly accepted 85959ef's manifest/lock:\n${initialNpm.output}`);
    assert.match(initialNpm.output, /Invalid: lock file|Missing: .* from lock file/i);
    const currentNpm = npmCheck("axiom-ec897", axiomCurrentPackage, axiomCurrentLock);
    assert.equal(currentNpm.status, 0, `npm ci dry-run rejected ec897393's package pair:\n${currentNpm.output}`);
    const directNpm = npmCheck("direct-merge", autoPackage, autoLock);
    assert.equal(directNpm.status, 0, `npm ci dry-run rejected the auto-merged package pair:\n${directNpm.output}`);
    console.log("Optional npm check: 85959ef fails lock validation; ec897393 and direct auto-merge pass; no node_modules or lifecycle scripts.");
  }

  console.log(`Sources: main ${refs.main}; #160 ${refs.candidate}; AXIOM history ${refs.axiomInitial}; observed AXIOM tip ${refs.axiomCurrent}.`);
  console.log(`Direct merge: expected unresolved conflicts in ${conflictPaths.join(", ")}.`);
  console.log("Package roots: main, #160, direct merge and ec897393 are consistent; historical 85959ef has 4 direct mismatches.");
  console.log("Test inventory: direct merge and ec897393 invoke lock-libc + brand-name; 85959ef omitted both.");
  console.log("Current script gap: ec897393 omits esbuild from manifest/lock although its study-evidence workflow runs a harness importing it.");
  console.log("Security contracts: main 9/9; ec897393 self-contract 6/6; main contract rejects ec897393 on 3 checks.");
  console.log("Negative controls: removing the commit pin or widening the path fails the main contract independently.");
  console.log("Libc control: ec897393 actual guard 3/3; removing one field fails and names the binding.");
  console.log("No checkout/ref was changed. git merge-tree may have written unreachable Git objects; temp snapshots were removed.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
