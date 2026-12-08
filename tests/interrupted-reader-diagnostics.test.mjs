import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Override only for A/B against immutable archived scripts; never affects product.
const script = process.env.DMR_DIAGNOSTIC_SCRIPT ?? resolve(dirname(fileURLToPath(import.meta.url)), "../scripts/report-interrupted-reader.mjs");
function run(path, body, nodeArgs = []) {
  const cwd = mkdtempSync(join(tmpdir(), "dmr-diagnostic-test-"));
  try {
    const file = join(cwd, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
    const stdout = execFileSync(process.execPath, [...nodeArgs, script], { cwd, encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe"] });
    const line = stdout.split("\n").find(line => line.includes(`diagnostic: ${path} `));
    assert.ok(line, `Missing diagnostic for ${path}`);
    assert.ok(line.startsWith("::error title=Browser audit::"));
    return line;
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

test("canonical checkpoint preserves errors, identity and recent rows", () => {
  const line = run("browser-audit/canonical-reader/report.json", JSON.stringify({ revision: "exact-sha", completed: false,
    inProgress: "blocked-script", results: [0, 1, 2, 3], errors: ["actual failure"] }));
  for (const part of ['"revision": "exact-sha"', '"completed": false', '"inProgress": "blocked-script"', '"checks": 4', '"actual failure"']) assert.ok(line.includes(part), part);
  assert.match(line, /"recent": \[%0A {4}1,/);
});

test("investigation array reports do not collapse to empty objects", () => {
  for (const path of ["browser-audit/investigation/report.json", "browser-audit/investigation-acts/report.json"]) {
    const line = run(path, JSON.stringify([{ id: "old" }, { id: "one" }, { id: "two" }, { id: "three" }]));
    assert.ok(line.includes('"checks": 4'));
    for (const id of ["one", "two", "three"]) assert.ok(line.includes(`"${id}"`));
    assert.ok(!line.includes('"old"'));
  }
});

test("explicit failures take precedence over auxiliary errors", () => {
  const line = run("browser-audit/reader-gate-mutations/report.json", JSON.stringify({ failures: ["primary"], errors: ["secondary"] }));
  assert.ok(line.includes("primary"));
  assert.ok(!line.includes("secondary"));
});

test("incomplete JSON remains bounded and command-escaped", () => {
  const line = run("browser-audit/canonical-reader/report.json", '{"HEAD":"100%\r\n::warning::injected",' + "x".repeat(5000) + "TAIL");
  assert.ok(line.includes("100%25%0D%0A::warning::injected"));
  assert.ok(line.endsWith("TAIL"));
  assert.ok(line.includes("diagnostic truncated"));
  assert.ok(Buffer.byteLength(line, "utf8") <= 4096);
  assert.ok(!line.includes("\r"));
});

for (const [label, value] of [["percent", "%"], ["CRLF", "\r\n"], ["unicode", "Кадр🎬"], ["mixed", "%\r\nКадр🎬"]]) {
  test(`escaped UTF-8 annotation budget includes prefix for ${label}`, () => {
    const line = run("browser-audit/canonical-reader/report.json", JSON.stringify({ errors: ["BEGIN" + value.repeat(6000) + "END"] }));
    assert.ok(Buffer.byteLength(line, "utf8") <= 4096, `encoded bytes: ${Buffer.byteLength(line, "utf8")}`);
    assert.ok(line.includes("BEGIN"));
    assert.ok(line.includes("END"));
    assert.ok(line.includes("diagnostic truncated"));
    assert.ok(!line.includes("\ufffd"));
    assert.ok(!line.includes("\r"));
    assert.ok(!line.includes("\n"));
  });
}

test("short escaped Unicode diagnostic is preserved without truncation", () => {
  const line = run("browser-audit/canonical-reader/report.json", JSON.stringify({ errors: ["Кадр 🎬 100%"] }));
  assert.ok(line.includes("Кадр 🎬 100%25"));
  assert.ok(!line.includes("diagnostic truncated"));
});

for (const value of ["%", "\r\n", "Кадр🎬", "%\r\nКадр🎬"]) {
  test(`malformed raw log stays within escaped byte budget: ${JSON.stringify(value)}`, () => {
    const line = run("browser-audit/canonical-reader/report.json", "BEGIN" + value.repeat(6000) + "END");
    assert.ok(Buffer.byteLength(line, "utf8") <= 4096);
    assert.ok(line.includes("BEGIN"));
    assert.ok(line.endsWith("END"));
    assert.ok(!line.includes("\ufffd"));
    assert.ok(!line.includes("\r"));
    assert.ok(!line.includes("\n"));
  });
}


test("large malformed diagnostic retains endpoints under a limited heap", () => {
  // A real CLI subprocess: the old Array.from formatter exhausts this heap.
  // This bounds formatter overhead, not readFileSync/JSON.parse input memory.
  const line = run("browser-audit/canonical-reader/report.json",
    "BEGIN" + "x".repeat(32 * 1024 * 1024) + "END", ["--max-old-space-size=128"]);
  assert.ok(Buffer.byteLength(line, "utf8") <= 4096);
  assert.ok(line.includes("BEGIN"));
  assert.ok(line.endsWith("END"));
  assert.ok(!line.includes("\ufffd"));
});
