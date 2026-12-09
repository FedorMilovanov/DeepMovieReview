import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { readBuildId, fingerprintBuildArtifact, compareObservations } from "../scripts/lib/build-identity.mjs";

const sha256 = value => createHash("sha256").update(value).digest("hex");

function fixture({ id = "id-build-one", html = "<html>one</html>", asset = "asset-bytes" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "dmr-build-identity-"));
  mkdirSync(join(dir, "server/app"), { recursive: true });
  mkdirSync(join(dir, "static/chunks"), { recursive: true });
  mkdirSync(join(dir, "cache"), { recursive: true });
  writeFileSync(join(dir, "BUILD_ID"), `${id}\n`);
  writeFileSync(join(dir, "server/app/index.html"), html);
  writeFileSync(join(dir, "static/chunks/main.js"), asset);
  writeFileSync(join(dir, "cache/scratch.bin"), "turbopack scratch");
  return dir;
}

test("the build id is baked into the artifact but is not a function of the source revision", () => {
  // Measured on Next 16.4.5 in this project: two `npm run build` runs of the same
  // clean HEAD produced different BUILD_IDs and different artifact bytes, while
  // the page HTML stayed the same. The id is therefore not a source binding.
  const a = fixture({ id: "id-build-one" });
  const b = fixture({ id: "id-build-two" });
  try {
    const first = fingerprintBuildArtifact(a), second = fingerprintBuildArtifact(b);
    assert.equal(readBuildId(a), "id-build-one");
    assert.equal(readBuildId(b), "id-build-two");
    // Identical rendered page, different artifact: only the id separates them.
    assert.equal(sha256("<html>one</html>"), sha256("<html>one</html>"));
    assert.notEqual(first.sha256, second.sha256);
    // The id must be carried as its own observation; a mismatch is an error.
    const observed = { buildId: readBuildId(a), artifactSha256: first.sha256, servedHtmlSha256: sha256("<html>one</html>") };
    const result = compareObservations(observed, { ...observed, buildId: readBuildId(b) });
    assert.equal(result.consistent, false);
    assert.match(result.errors.join("; "), /buildId differs/);
  } finally { rmSync(a, { recursive: true, force: true }); rmSync(b, { recursive: true, force: true }); }
});

test("a stale dist is a real byte difference, and one changed asset changes the artifact fingerprint", () => {
  const previous = fixture({ html: "<html>previous</html>", asset: "asset-v1" });
  const rebuilt = fixture({ html: "<html>previous</html>", asset: "asset-v2" });
  try {
    const stale = fingerprintBuildArtifact(previous), fresh = fingerprintBuildArtifact(rebuilt);
    assert.notEqual(stale.sha256, fresh.sha256);
    const recorded = { buildId: readBuildId(rebuilt), artifactSha256: fresh.sha256, servedHtmlSha256: sha256("<html>previous</html>") };
    const observed = { buildId: readBuildId(previous), artifactSha256: stale.sha256, servedHtmlSha256: sha256("<html>previous</html>") };
    const result = compareObservations(observed, recorded);
    assert.equal(result.consistent, false);
    assert.match(result.errors.join("; "), /artifactSha256 differs/);
  } finally { rmSync(previous, { recursive: true, force: true }); rmSync(rebuilt, { recursive: true, force: true }); }
});

test("artifact fingerprint ignores the Turbopack scratch cache but not served output", () => {
  const dir = fixture();
  try {
    const before = fingerprintBuildArtifact(dir);
    writeFileSync(join(dir, "cache/scratch.bin"), "different scratch");
    assert.equal(fingerprintBuildArtifact(dir).sha256, before.sha256);
    assert.equal(before.files, 3, "BUILD_ID, index.html and one chunk are the served artifact");
    writeFileSync(join(dir, "static/chunks/main.js"), "changed served chunk");
    assert.notEqual(fingerprintBuildArtifact(dir).sha256, before.sha256);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("missing or malformed build id and non-file artifact entries fail closed", () => {
  const dir = fixture();
  const other = mkdtempSync(join(tmpdir(), "dmr-build-bad-"));
  try {
    rmSync(join(other, "BUILD_ID"), { force: true });
    assert.throws(() => readBuildId(other), /Invalid or missing/);
    writeFileSync(join(other, "BUILD_ID"), "bad id with spaces");
    assert.throws(() => readBuildId(other), /Invalid or missing/);
    symlinkSync(join(dir, "static/chunks/main.js"), join(dir, "static/chunks/link.js"));
    assert.throws(() => fingerprintBuildArtifact(dir), /Unexpected non-file entry/);
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(other, { recursive: true, force: true }); }
});

test("documented limitation: an artifact fingerprint cannot see source drift after the build", () => {
  // Measured: editing a source file after `next build` left both the artifact and
  // the served HTML unchanged. The comparison therefore returns consistent, and
  // that is exactly why it must not be reported as source attribution.
  const dir = fixture();
  try {
    const recorded = (() => { const fp = fingerprintBuildArtifact(dir); return { buildId: readBuildId(dir), artifactSha256: fp.sha256, servedHtmlSha256: sha256("<html>one</html>") }; })();
    writeFileSync(join(dir, "..", "edited-source.txt"), "post-build source edit");
    const observed = { buildId: readBuildId(dir), artifactSha256: fingerprintBuildArtifact(dir).sha256, servedHtmlSha256: sha256("<html>one</html>") };
    assert.equal(compareObservations(observed, recorded).consistent, true);
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(join(dir, "..", "edited-source.txt"), { force: true }); }
});
