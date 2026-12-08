import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = process.env.DMR_PACKAGE_ROOT
  ? resolve(process.env.DMR_PACKAGE_ROOT)
  : dirname(dirname(fileURLToPath(import.meta.url)));
const workflowPath = join(root, ".github/workflows/study-evidence.yml");
const scriptPath = join(root, "scripts/loop-src-regression.mjs");

test("the study-evidence loop harness declares its pinned direct bundler dependency", () => {
  // This branch-bound pre-integration workflow is absent from normal main.
  // When it is present and invokes the harness, its imports must install cleanly.
  if (!existsSync(workflowPath)) return;
  const workflow = readFileSync(workflowPath, "utf8");
  if (!/\bnode\s+scripts\/loop-src-regression\.mjs\b/.test(workflow)) return;

  assert.ok(existsSync(scriptPath), "study-evidence invokes a missing loop-source regression script");
  const source = readFileSync(scriptPath, "utf8");
  const importsEsbuild = /\bfrom\s+["']esbuild["']|\bimport\s*\(\s*["']esbuild["']\s*\)|\brequire\(\s*["']esbuild["']\s*\)/.test(source);
  if (!importsEsbuild) return;

  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
  const directSpec = manifest.dependencies?.esbuild ?? manifest.devDependencies?.esbuild;
  assert.ok(directSpec, "loop-source harness imports esbuild but package.json has no direct esbuild dependency");
  assert.match(directSpec, /^\d+\.\d+\.\d+$/, "esbuild must be pinned to an exact version");

  const lockedSpec = lock.packages?.[""]?.dependencies?.esbuild
    ?? lock.packages?.[""]?.devDependencies?.esbuild;
  assert.equal(lockedSpec, directSpec, "package-lock root must carry the direct esbuild pin");
  assert.equal(lock.packages?.["node_modules/esbuild"]?.version, directSpec,
    "the direct esbuild package must be present in the lock");
});
