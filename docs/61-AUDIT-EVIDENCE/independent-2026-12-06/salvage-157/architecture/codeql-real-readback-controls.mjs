// Usage: node this-file.mjs CHECK_JSON ANNOTATIONS_JSON
// Inputs are read-only API responses; mutations below are in memory only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { decodeEvidence } from "../../../../../scripts/lib/evidence-transfer.mjs";
import { validateFullCodeQL } from "../../../../../scripts/check-full-codeql.mjs";
const revision = "a1ad3b618654eacea798222a8cba8ce2feea3ac8";
for (const path of ["scripts/lib/evidence-transfer.mjs", "scripts/check-full-codeql.mjs"]) {
  assert.deepEqual(readFileSync(path), execFileSync("git", ["show", `${revision}:${path}`]),
    "Executed local module must equal the exact candidate module");
}
const check = JSON.parse(readFileSync(process.argv[2], "utf8"));
const rows = JSON.parse(readFileSync(process.argv[3], "utf8"));
const original = decodeEvidence(check, rows, revision);
const scan = original.payload.scans[0];
const raw = Buffer.from(scan.base64, "base64");
assert.equal(raw.length, scan.bytes);
assert.equal(createHash("sha256").update(raw).digest("hex"), scan.sha256);
const sarif = JSON.parse(raw);
const sources = execFileSync("git", ["ls-tree", "-r", "--name-only", revision], { encoding: "utf8" })
  .trim().split("\n").filter(path => /\.(?:[cm]?js|jsx|ts|tsx)$/.test(path)).sort();
const controls = [];
assert.throws(() => validateFullCodeQL(sarif, "javascript", sources), /CodeQL reported findings: js\/http-to-file-access/);
controls.push({ name: "exact-source-validator", result: "rejects original SARIF at finding assertion", expectedSources: sources.length });
// This is a sensitivity control, not corrected evidence or a proposed fix.
const noFinding = structuredClone(sarif);
assert.equal(noFinding.runs[0].results.length, 1);
noFinding.runs[0].results = [];
const cleanControl = validateFullCodeQL(noFinding, "javascript", sources);
controls.push({ name: "synthetic-result-removal", result: "passes other complete-scan assertions", summary: cleanControl });
assert.throws(() => decodeEvidence(check, rows, "b".repeat(40)), /Unexpected check head|Unexpected evidence revision/);
controls.push({ name: "wrong-revision", result: "rejected" });
assert.throws(() => decodeEvidence(check, rows.slice(1), revision), /Missing or extra chunks/);
controls.push({ name: "missing-real-chunk", result: "rejected" });
const corrupt = structuredClone(rows);
corrupt[0].message = (corrupt[0].message[0] === "A" ? "B" : "A") + corrupt[0].message.slice(1);
assert.throws(() => decodeEvidence(check, corrupt, revision), /digest|hash|SHA|integrity/i);
controls.push({ name: "altered-real-chunk", result: "rejected before payload accepted" });
console.log(JSON.stringify({ revision, checkId: check.id, readOnly: true, controls,
  limits: "Original published evidence readback + local validator, no new scan/CI/publication. Result-removal control is deliberately synthetic, does not establish false positive or justify suppression. No exploitability assessment." }, null, 2));
