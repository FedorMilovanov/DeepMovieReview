import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workflow = readFileSync(resolve(root, ".github/workflows/secret-scan.yml"), "utf8");
const gitleaksConfig = readFileSync(resolve(root, ".gitleaks.toml"), "utf8");

test("secret scanning is explicitly read-only", () => {
  const match = workflow.match(/^permissions:\n((?:  [^\n]*\n)+)/m);
  assert.ok(match, "top-level permissions block must exist");
  assert.deepEqual(match[1].trim().split("\n").map(line => line.trim()), ["contents: read"]);
  assert.doesNotMatch(workflow, /write-all|security-events:\s*write|contents:\s*write|actions:\s*write/);
});

test("every external action is pinned to a full SHA and version comment", () => {
  const lines = workflow.split(/\r?\n/).filter(line => /^\s+uses:\s*/.test(line));
  assert.equal(lines.length, 1, "expected only the pinned checkout action");
  for (const line of lines) {
    assert.match(line, /^\s+uses:\s+[^@\s]+@[0-9a-f]{40}\s+#\s+v\d+\.\d+\.\d+\s*$/, line);
  }
});

test("Gitleaks container image is pinned by version and immutable linux/amd64 digest", () => {
  assert.match(workflow, /ghcr\.io\/gitleaks\/gitleaks:v8\.30\.1@sha256:b109bc5f8f76a38196a3e413704fc5b9e3c32360bce4e4b603bd6f45b3721dbb/);
});

test("full-history scan runs on main PRs, pushes, schedule and manual dispatch", () => {
  assert.match(workflow, /^  push:\n    branches: \["main"\]/m);
  assert.match(workflow, /^  pull_request:\n    branches: \["main"\]/m);
  assert.match(workflow, /^  schedule:/m);
  assert.match(workflow, /^  workflow_dispatch:/m);
  assert.match(workflow, /fetch-depth: 0/);
  assert.match(workflow, /--all --full-history --sparse/);
  assert.match(workflow, /--config=\.gitleaks\.toml/);
  assert.match(workflow, /--redact/);
  assert.match(workflow, /--network none/);
});

test("Gitleaks extends default rules and scopes its false-positive suppression narrowly", () => {
  assert.match(gitleaksConfig, /^\[extend\]\nuseDefault = true$/m);
  assert.equal((gitleaksConfig.match(/^\[\[allowlists\]\]$/gm) ?? []).length, 1);
  assert.match(gitleaksConfig, /^condition = "AND"$/m);
  assert.match(gitleaksConfig, /^description = "Non-secret Film 001 master SHA-256 in archived overflow evidence"$/m);
  assert.match(gitleaksConfig, /not authentication credentials/);
  assert.ok(gitleaksConfig.includes('commits = ["6b48feafe45628957424826bc30892f76b3abfb3"]'));
  assert.ok(gitleaksConfig.includes("paths = ['''^\\.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit\\.json$''']"));
  assert.ok(gitleaksConfig.includes('targetRules = ["generic-api-key"]'));
  assert.doesNotMatch(gitleaksConfig, /^\s*(?:regexes|stopwords)\s*=/m);
});

test("failed scans publish only bounded, sanitized diagnostic metadata", () => {
  assert.match(workflow, /-v "\$RUNNER_TEMP:\/report"/);
  assert.match(workflow, /--report-format=json/);
  assert.match(workflow, /--report-path=\/report\/gitleaks-full-history\.json/);
  assert.match(workflow, /node scripts\/summarize-gitleaks-report\.mjs "\$report"/);
  assert.doesNotMatch(workflow, /upload-artifact/);
});
