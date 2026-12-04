// The Actions log/artifact store can be unavailable to a reviewer. Preserve a
// bounded, escaped diagnostic in the check when the browser step fails. This
// never changes or substitutes for the failing audit.
import { existsSync, readFileSync, statSync } from "node:fs";
import { workflowError } from "./lib/audit-report.mjs";
import { diagnosticFailed, diagnosticInventory, orderDiagnostics } from "./lib/interrupted-diagnostics.mjs";

const engines = ["chromium", "firefox", "webkit"];
const paths = [
  // Fallback priority only. R46 / D54: GitHub keeps the first ten annotations of
  // a step, and on run 46816040951 this reading-first order spent the quota on
  // healthy engines while the failing webkit mobile log was never published.
  // orderDiagnostics now publishes the failing surface first; this list only
  // orders the healthy remainder, and still covers every engine and surface.
  ...engines.flatMap(engine => [
    `browser-audit/reading-${engine}/results.json`,
    `/tmp/dmr-reading-${engine}.log`,
  ]),
  "/tmp/dmr-pdf-inspection.log",
  ...engines.flatMap(engine => [
    `/tmp/dmr-reader-${engine}.log`,
    `browser-audit/reader-${engine}/results.json`,
    `/tmp/dmr-mobile-${engine}.log`,
    `browser-audit/mobile-${engine}/summary.json`,
  ]),
  "/tmp/dmr-browser-audit.log",
  "/tmp/dmr-axe-audit.log",
  "/tmp/deep-movie-review-browser-next.log",
];
const entries = [];
for (const [priority, path] of paths.entries()) {
  if (!existsSync(path)) continue;
  const body = readFileSync(path, "utf8");
  entries.push({ path, priority, body, mtimeMs: statSync(path).mtimeMs, failed: diagnosticFailed(path, body) });
}
if (entries.length === 0) {
  console.log(workflowError("Browser audit failed before any audit or server log was available."));
} else {
  const ordered = orderDiagnostics(entries);
  // The inventory is published first so the annotation budget cannot hide which
  // surfaces existed and which of them failed.
  console.log(workflowError(diagnosticInventory(ordered)));
  for (const { path, body, failed } of ordered) {
    let excerptSource = body;
    if (path.endsWith(".json")) {
      try {
        const report = JSON.parse(body);
        excerptSource = JSON.stringify({ revision: report.revision, browser: report.browser, completed: report.completed, inProgress: report.inProgress,
          checks: report.results?.length, recent: report.results?.slice(-3), failures: report.failures }, null, 2);
      } catch { /* keep the incomplete bytes as diagnostic evidence */ }
    }
    // GitHub truncates an individual annotation around 4096 characters. Leave
    // room for its prefix so both identity/first failure and the tail survive.
    const excerpt = excerptSource.length <= 3400 ? excerptSource : `${excerptSource.slice(0, 1650)}\n… diagnostic truncated …\n${excerptSource.slice(-1650)}`;
    const state = failed ? "FAILING surface; bounded to 3400 characters" : "bounded to 3400 characters";
    console.log(workflowError(`Interrupted audit diagnostic: ${path} (${state})\n${excerpt}`));
  }
}
