// Empirical build-identity controls. These functions acquire what they can
// observe locally and fail closed; they are NOT a release gate on their own and
// do NOT identify Git source. Label them as measurement, not attestation.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const sha256 = value => createHash("sha256").update(value).digest("hex");

// Next's `.next/BUILD_ID` is not derived from git in this project: with no
// `generateBuildId`, next falls back to its nanoid. Reproduce that property
// instead of assuming, so a committed or copied id cannot pass as a binding.
export function readBuildId(distDir) {
  let raw;
  try { raw = readFileSync(join(distDir, "BUILD_ID"), "utf8"); }
  catch { throw new Error("Invalid or missing Next build ID: .next/BUILD_ID is unreadable"); }
  const id = raw.trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new Error("Invalid or missing Next build ID");
  return id;
}

// Hash the served artifact itself, not the source checkout and not the id.
// `.next/cache` is excluded: it is Turbopack's scratch area, not served output.
export function fingerprintBuildArtifact(distDir, { ignore = ["cache"] } = {}) {
  const root = resolve(distDir);
  const files = [];
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (full === root) continue;
      const rel = relative(root, full).split(sep).join("/");
      if (ignore.some(prefix => rel === prefix || rel.startsWith(`${prefix}/`))) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push({ path: rel, sha256: sha256(readFileSync(full)), bytes: statSync(full).size });
      else throw new Error(`Unexpected non-file entry in build artifact: ${rel}`);
    }
  };
  walk(root);
  if (!files.length) throw new Error("Empty build artifact");
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { sha256: sha256(JSON.stringify(files.map(file => [file.path, file.sha256]))), files: files.length, bytes: files.reduce((sum, file) => sum + file.bytes, 0) };
}

// A BUILD_ID is only evidence when the bytes behind it still match the bytes
// that were observed. This compares observations the caller actually made.
export function compareObservations(observation, recorded) {
  const errors = [];
  for (const field of ["buildId", "artifactSha256", "servedHtmlSha256"]) {
    if (typeof recorded?.[field] !== "string" || !recorded[field]) { errors.push(`${field} missing from record`); continue; }
    if (observation?.[field] !== recorded[field]) errors.push(`${field} differs: observed ${observation?.[field]}, recorded ${recorded[field]}`);
  }
  return { consistent: errors.length === 0, errors, note: "Comparison of supplied observations only; it does not collect them." };
}
