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
  assert.match(workflow, /--config=\/repo\/\.gitleaks\.toml/);
  assert.match(workflow, /--redact/);
  assert.match(workflow, /--network none/);
});

test("a red scan names its findings instead of dying silently", () => {
  // 662d287..f75b2f7: five consecutive runs failed with exit code 2 and no
  // finding was visible, because the report went to the container's own /tmp.
  // The report must be host-mounted and a failing scan must publish named
  // findings through a diagnostics step that still runs after the red step.
  assert.match(workflow, /id: gitleaks/);
  assert.match(workflow, /-v "\$\{RUNNER_TEMP\}\/gitleaks:\/out"/);
  assert.match(workflow, /--report-path=\/out\/gitleaks-full-history\.json/);
  assert.doesNotMatch(workflow, /--report-path=\/tmp\//);
  assert.match(workflow, /if: always\(\) && steps\.gitleaks\.outcome == 'failure'/);
  assert.match(workflow, /::error title=Gitleaks/);
  assert.match(workflow, /--redact/);
});

test("the scan reads a config that extends, never replaces, the default rules", () => {
  assert.match(workflow, /--config=\/repo\/\.gitleaks\.toml/);
  assert.match(gitleaksConfig, /\[extend\]\s*\n\s*useDefault = true/);
  assert.equal((gitleaksConfig.match(/\[\[allowlists\]\]/g) ?? []).length, 2);
});

test("Gitleaks extends default rules and scopes its false-positive suppression narrowly", () => {
  // One measured false positive is documented instead of the ruleset being
  // weakened: .capture/gm-02 provenance digests are SHA-256 hashes of the film
  // assets, stored under a field literally named "token" (commit 6b48fea).
  // Suppression is pinned to that single commit and exact path: every other
  // commit, path and rule stays under the full-history scan.
  assert.match(gitleaksConfig, /^\[extend\]\nuseDefault = true$/m);
  // Two narrow suppressions, each one commit + one path + one rule. The count is
  // pinned so a broad allowlist cannot be added casually: CI 48022415341 flagged
  // a public commit SHA in an archived review note, and the fix had to keep the
  // same shape rather than suppress the path or the rule.
  assert.equal((gitleaksConfig.match(/^\[\[allowlists\]\]$/gm) ?? []).length, 2);
  assert.match(gitleaksConfig, /^condition = "AND"$/m);
  assert.ok(gitleaksConfig.includes('commits = ["6b48feafe45628957424826bc30892f76b3abfb3"]'));
  assert.ok(gitleaksConfig.includes("paths = ['''^\\.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit\\.json$''']"));
  assert.ok(gitleaksConfig.includes('targetRules = ["generic-api-key"]'));
  assert.ok(gitleaksConfig.includes('commits = ["04320a223ef25da48f48c3c276a0f2d3c4f948d5"]'), "the SHA false positive is pinned to its own commit");
  for (const block of gitleaksConfig.split("[[allowlists]]").slice(1)) {
    assert.match(block, /^condition = "AND"$/m, "every suppression must be conjunctive");
    assert.match(block, /^commits = \[/m, "every suppression must name commits");
    assert.match(block, /^paths = \[/m, "every suppression must name paths");
    assert.match(block, /^targetRules = \[/m, "every suppression must name rules");
    assert.doesNotMatch(block, /^commits = \[\]/m);
  }
  assert.doesNotMatch(gitleaksConfig, /^\s*(?:regexes|stopwords)\s*=/m);
});

test("failed scans publish only bounded, sanitized diagnostic metadata", () => {
  assert.match(workflow, /--report-format=json/);
  assert.match(workflow, /node scripts\/summarize-gitleaks-report\.mjs "\$report"/);
  assert.doesNotMatch(workflow, /upload-artifact/);
});
