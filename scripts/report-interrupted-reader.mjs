// The Actions log/artifact store can be unavailable to a reviewer. Preserve a
// bounded, escaped diagnostic in the check when the browser step fails. This
// never changes or substitutes for the failing audit.
import { existsSync, readFileSync } from "node:fs";
import { workflowError } from "./lib/audit-report.mjs";

// Bound the emitted workflow command, not the unescaped JavaScript string.
// Count UTF-8 bytes and retain complete code points/escape tokens at both ends.
function boundedWorkflowError(message) {
  const maximum = 4096;
  // Only encode a bounded candidate. Encoding or Array.from on the whole log
  // can exhaust the diagnostic process before it emits its bounded output.
  if (message.length <= maximum) {
    const encoded = workflowError(message);
    if (Buffer.byteLength(encoded, "utf8") <= maximum) return encoded;
  }
  const prefix = workflowError("");
  const encode = value => workflowError(value).slice(prefix.length);
  const marker = encode("\n… diagnostic truncated …\n");
  const available = maximum - Buffer.byteLength(prefix + marker, "utf8");
  let head = "", tail = "", headBytes = 0, tailBytes = 0, left = 0;
  for (; left < message.length;) {
    const point = String.fromCodePoint(message.codePointAt(left));
    const token = encode(point);
    const bytes = Buffer.byteLength(token, "utf8");
    if (headBytes + bytes > Math.floor(available / 2)) break;
    head += token;
    headBytes += bytes;
    left += point.length;
  }
  for (let right = message.length; right > left;) {
    let start = right - 1;
    const last = message.charCodeAt(start);
    if (last >= 0xdc00 && last <= 0xdfff && start > left) {
      const previous = message.charCodeAt(start - 1);
      if (previous >= 0xd800 && previous <= 0xdbff) start--;
    }
    const token = encode(message.slice(start, right));
    const bytes = Buffer.byteLength(token, "utf8");
    if (tailBytes + bytes > available - headBytes) break;
    tail = token + tail;
    tailBytes += bytes;
    right = start;
  }
  return prefix + head + marker + tail;
}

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
  console.log(boundedWorkflowError(`Interrupted audit diagnostic: ${path} (bounded to 4096 escaped UTF-8 bytes)\n${body}`));
}
if (!found) console.log(boundedWorkflowError("Browser audit failed before any audit or server log was available."));
