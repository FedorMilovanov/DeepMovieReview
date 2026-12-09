import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

// DMR_PACKAGE_ROOT lets this guard be exercised against isolated merge trees;
// the normal npm test path always checks the repository containing this file.
const root = process.env.DMR_PACKAGE_ROOT
  ? resolve(process.env.DMR_PACKAGE_ROOT)
  : dirname(dirname(fileURLToPath(import.meta.url)));
const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const lockRoot = lock.packages?.[""];

test("package-lock root identity and dependency declarations match package.json", () => {
  assert.ok(lockRoot && typeof lockRoot === "object", "package-lock.json must contain packages['']");
  assert.equal(lock.name, manifest.name, "package-lock.json name must match package.json");
  assert.equal(lock.version, manifest.version, "package-lock.json version must match package.json");
  assert.equal(lockRoot.name, manifest.name, "package-lock root name must match package.json");
  assert.equal(lockRoot.version, manifest.version, "package-lock root version must match package.json");

  for (const field of [
    "dependencies",
    "devDependencies",
    "optionalDependencies",
    "peerDependencies",
    "peerDependenciesMeta",
  ]) {
    assert.deepEqual(lockRoot[field] ?? {}, manifest[field] ?? {},
      `package-lock root ${field} must match package.json`);
  }
});
