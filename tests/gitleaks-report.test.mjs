import test from "node:test";
import assert from "node:assert/strict";
import { formatGitleaksDiagnostics } from "../scripts/summarize-gitleaks-report.mjs";

test("Gitleaks diagnostics expose location metadata but never report content", () => {
  const privateValue = "ghp_do_not_print_this_value_1234567890";
  const output = formatGitleaksDiagnostics([{
    RuleID: "example-token",
    File: "src/security-fixture.ts",
    StartLine: 27,
    Commit: "a".repeat(40),
    Match: privateValue,
    Secret: privateValue,
    Description: `detected ${privateValue}`,
    Message: `commit message ${privateValue}`,
    Author: privateValue,
    Email: `${privateValue}@example.invalid`,
  }]).join("\n");

  assert.match(output, /rule=example-token file=src\/security-fixture\.ts line=27 commit=aaaaaaaaaaaa/);
  assert.match(output, /secret values omitted/);
  assert.doesNotMatch(output, /do_not_print_this_value|ghp_/);
});

test("untrusted metadata cannot inject workflow commands or raw line breaks", () => {
  const output = formatGitleaksDiagnostics([{
    RuleID: "bad rule::error",
    File: "src/file.ts\n::error title=injected::secret",
    StartLine: "12\n::error",
    Commit: "not-a-commit",
  }]).join("\n");

  assert.equal((output.match(/::warning title=Gitleaks finding::/g) ?? []).length, 1);
  assert.doesNotMatch(output, /\n::error|title=injected/);
  assert.match(output, /rule=unknown-rule/);
  assert.match(output, /line=unknown commit=unknown/);
});

test("diagnostics are bounded if the scan reports many findings", () => {
  const report = Array.from({ length: 50 }, (_, index) => ({
    RuleID: `rule-${index}`,
    File: `src/file-${index}.ts`,
    StartLine: index + 1,
    Commit: "b".repeat(40),
  }));
  const output = formatGitleaksDiagnostics(report);

  assert.equal(output.filter((line) => line.startsWith("::warning")).length, 40);
  assert.ok(output.at(-1).includes("10 additional finding(s) omitted"));
});
