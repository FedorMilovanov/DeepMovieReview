// The Actions log/artifact store can be unavailable to a reviewer. Preserve a
// bounded, escaped diagnostic in the check when the browser step fails. This
// never changes or substitutes for the failing audit.
import { existsSync, readFileSync } from "node:fs";
import { workflowError } from "./lib/audit-report.mjs";

const engines = ["chromium", "firefox", "webkit"];
const paths = [
  // Report reading failures first: Actions limits annotations per step, and
  // older reader/mobile logs must not crowd out the test that just failed.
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
  "/tmp/dmr-investigation.log",
  "browser-audit/canonical-reader/report.json",
  "browser-audit/reader-gate-mutations/report.json",
  "browser-audit/investigation/report.json",
  "browser-audit/investigation-acts/report.json",
  "/tmp/dmr-investigation-next.log",
  "/tmp/dmr-browser-audit.log",
  "/tmp/dmr-axe-audit.log",
  "/tmp/deep-movie-review-browser-next.log",
];
let found = 0;
for (const path of paths) {
  if (!existsSync(path)) continue;
  found++;
  let body = readFileSync(path, "utf8");
  if (path.endsWith(".json")) {
    try {
      const report = JSON.parse(body);
      // Investigation audits persist arrays, not checkpoint objects. Preserve
      // their count and last rows instead of reducing a valid report to {}.
      body = JSON.stringify(Array.isArray(report) ? { checks: report.length, recent: report.slice(-3) } : { revision: report.revision, browser: report.browser, completed: report.completed, inProgress: report.inProgress,
        checks: report.results?.length, recent: report.results?.slice(-3), failures: report.failures ?? report.errors }, null, 2);
    } catch { /* keep the incomplete bytes as diagnostic evidence */ }
  }
  // GitHub truncates an individual annotation around 4096 characters. Leave
  // room for its prefix so both identity/first failure and the tail survive.
  const excerpt = body.length <= 3400 ? body : `${body.slice(0, 1650)}\n… diagnostic truncated …\n${body.slice(-1650)}`;
  console.log(workflowError(`Interrupted audit diagnostic: ${path} (bounded to 3400 characters)\n${excerpt}`));
}
if (!found) console.log(workflowError("Browser audit failed before any audit or server log was available."));
