import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workflow = readFileSync(resolve(root, ".github/workflows/secret-scan.yml"), "utf8");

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
  assert.match(workflow, /--redact/);
  assert.match(workflow, /--network none/);
});

/* ── R69 / W31: a cancelled run must not keep measuring ── */

test("W31: long browser audits respect cancellation while cleanup keeps always()", () => {
  const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");
  const steps = [];
  const lines = ci.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const name = /^\s+- name: (.+)$/.exec(lines[i]);
    if (!name) continue;
    const condition = /^\s+if: (.+)$/.exec(lines[i + 1] ?? "") ?? null;
    // Комментарий между именем и условием допускается.
    let guard = condition;
    for (let j = i + 1; !guard && j < Math.min(i + 6, lines.length); j += 1) {
      if (/^\s+#/.test(lines[j])) { guard = /^\s+if: (.+)$/.exec(lines[j + 1] ?? ""); continue; }
      break;
    }
    steps.push({ name: name[1], condition: guard ? guard[1] : null });
  }
  const long = ["Deep-link landing audit", "Route stability audit", "Reader handover audit", "Spoiler byte contract audit"];
  for (const name of long) {
    const step = steps.find(s => s.name === name);
    assert.ok(step, `${name} must exist`);
    assert.ok(step.condition, `${name} must be conditional`);
    assert.match(step.condition, /always\(\)/, `${name} keeps always() for the failure path`);
    assert.match(step.condition, /!cancelled\(\)/, `${name} must not run after cancellation`);
    assert.match(step.condition, /steps\.browser_server\.outcome == 'success'/, `${name} still needs the server`);
  }
  // Уборка обязана остаться всегда: иначе отменённый прогон оставит сервер.
  const cleanup = steps.find(s => s.name === "Stop production server for browser audits");
  assert.ok(cleanup?.condition, "the cleanup step must stay conditional");
  assert.match(cleanup.condition, /always\(\)/);
  assert.ok(!/cancelled\(\)/.test(cleanup.condition), "cleanup must still run on a cancelled run");
  // Сохранение улик прерванного аудита тоже не должно зависеть от отмены.
  const preserve = steps.filter(s => /^Preserve interrupted/.test(s.name));
  assert.ok(preserve.length > 0, "interrupted-evidence preservation steps must exist");
  for (const step of preserve) {
    assert.match(step.condition ?? "", /always\(\)/, `${step.name} keeps always()`);
    assert.ok(!/!cancelled\(\)/.test(step.condition ?? ""), `${step.name} must still preserve evidence when cancelled`);
  }
});
