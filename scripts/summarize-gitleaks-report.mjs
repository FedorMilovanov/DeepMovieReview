import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MAX_ANNOTATIONS = 40;

function safeIdentifier(value, fallback) {
  const result = String(value ?? "");
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(result) ? result : fallback;
}

function safeFile(value) {
  const result = String(value ?? "")
    .replaceAll("\\", "/")
    .replace(/[^A-Za-z0-9._/-]/g, "_")
    .replace(/\/{2,}/g, "/")
    .slice(0, 180);
  return result || "unknown-file";
}

function safeLine(value) {
  const line = Number(value);
  return Number.isSafeInteger(line) && line > 0 ? String(line) : "unknown";
}

function safeCommit(value) {
  const commit = String(value ?? "");
  return /^[a-f0-9]{7,64}$/i.test(commit) ? commit.slice(0, 12) : "unknown";
}

/** Return allowlisted report metadata only; never include match, secret, or message fields. */
export function formatGitleaksDiagnostics(report) {
  const findings = Array.isArray(report) ? report : [];
  if (findings.length === 0) {
    return ["::notice title=Gitleaks diagnostics::No finding metadata was present in the report."];
  }

  const visible = findings.slice(0, MAX_ANNOTATIONS);
  const lines = [
    `::notice title=Gitleaks diagnostics::${findings.length} finding(s); secret values omitted.`,
    ...visible.map((finding) => {
      const rule = safeIdentifier(finding?.RuleID ?? finding?.ruleId, "unknown-rule");
      const file = safeFile(finding?.File ?? finding?.file);
      const line = safeLine(finding?.StartLine ?? finding?.startLine);
      const commit = safeCommit(finding?.Commit ?? finding?.commit);
      return `::warning title=Gitleaks finding::rule=${rule} file=${file} line=${line} commit=${commit}`;
    }),
  ];

  if (findings.length > visible.length) {
    lines.push(`::notice title=Gitleaks diagnostics::${findings.length - visible.length} additional finding(s) omitted.`);
  }
  return lines;
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : "";
if (invokedPath === import.meta.url) {
  const reportPath = process.argv[2];
  try {
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    for (const line of formatGitleaksDiagnostics(report)) console.log(line);
  } catch {
    // Do not echo report data or parse errors, which can contain sensitive content.
    console.log("::notice title=Gitleaks diagnostics::Report could not be parsed; raw data was not emitted.");
  }
}
