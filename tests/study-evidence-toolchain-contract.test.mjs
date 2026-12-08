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

test("the study-evidence workflow runs its loop harness under the locked fail-closed install", () => {
  // This branch-bound pre-integration workflow is absent from normal main.
  // When it invokes the harness, verify the real install/browser setup order as well as imports.
  if (!existsSync(workflowPath)) return;
  const workflow = readFileSync(workflowPath, "utf8");
  const harnessCommand = /^\s*node scripts\/loop-src-regression\.mjs\b/m.exec(workflow);
  if (!harnessCommand) return;

  assert.ok(existsSync(scriptPath), "study-evidence invokes a missing loop-source regression script");
  const node24Setup = /^[ \t]*node-version:[ \t]*24[ \t]*$/m.exec(workflow);
  assert.ok(node24Setup, "study-evidence lifecycle policy requires the Node 24 toolchain");
  const installCommand = /^[ \t]*(?:if[ \t]+![ \t]+)?npm[ \t]+ci\b[^\n]*/m.exec(workflow);
  assert.ok(installCommand, "study-evidence workflow has no executed locked npm ci command");
  assert.ok(node24Setup.index < installCommand.index, "Node 24 setup must precede npm ci");
  assert.ok(installCommand.index < harnessCommand.index, "npm ci must precede the loop harness");
  const installToHarness = workflow.slice(installCommand.index, harnessCommand.index);
  assert.doesNotMatch(installToHarness, /--ignore-scripts|--dangerously-allow-all-scripts|NPM_CONFIG_IGNORE_SCRIPTS/i,
    "workflow must not bypass lifecycle policy between install and harness execution");
  const browserInstall = /^[ \t]*run:[ \t]*npx[ \t]+playwright-core[ \t]+install[ \t]+--with-deps[ \t]+chromium\b[^\n]*/m.exec(workflow);
  assert.ok(browserInstall, "workflow must provision Chromium before the browser-level harness");
  assert.ok(browserInstall.index < harnessCommand.index, "Chromium setup must precede the loop harness");
  const source = readFileSync(scriptPath, "utf8");
  const importsEsbuild = /\bfrom\s+["']esbuild["']|\bimport\s*\(\s*["']esbuild["']\s*\)|\brequire\(\s*["']esbuild["']\s*\)/.test(source);
  if (!importsEsbuild) return;

  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
  const npmrc = readFileSync(join(root, ".npmrc"), "utf8");
  const directSpec = manifest.dependencies?.esbuild ?? manifest.devDependencies?.esbuild;
  assert.ok(directSpec, "loop-source harness imports esbuild but package.json has no direct esbuild dependency");
  assert.match(directSpec, /^\d+\.\d+\.\d+$/, "esbuild must be pinned to an exact version");
  assert.equal(manifest.allowScripts?.esbuild, false,
    "esbuild's install script must stay denied while its optional platform binary is used");
  assert.match(npmrc, /^strict-allow-scripts=true$/m,
    "unknown lifecycle scripts must remain fail-closed");

  const lockedSpec = lock.packages?.[""]?.dependencies?.esbuild
    ?? lock.packages?.[""]?.devDependencies?.esbuild;
  assert.equal(lockedSpec, directSpec, "package-lock root must carry the direct esbuild pin");
  assert.equal(lock.packages?.["node_modules/esbuild"]?.version, directSpec,
    "the direct esbuild package must be present in the lock");
});
