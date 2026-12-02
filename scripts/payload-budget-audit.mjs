/**
 * R52 / D62 — measure every public HTML document against the declared budget.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3210
 *   BASE_URL=http://127.0.0.1:3210 npm run audit:payload
 *
 * Routes are discovered from the build manifests, not from a hardcoded list, so
 * a new page family cannot be silently unmeasured. Long-reads carry the budget
 * already declared in premium-audit.mjs (PE01/PE06/PE07); every other page is
 * reported as `measured` because no limit has been declared for it.
 *
 * The audit exits non-zero when a declared budget is exceeded. That is a finding
 * about the product, not a defect of this tool, and the budget is never raised
 * here to turn the number green.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { measureHtmlSize } from "./lib/html-size.mjs";
import { discoverRoutes, evaluatePayload, splitDocument, PAYLOAD_METRICS } from "./lib/payload-budget.mjs";
import { wiringInventory } from "./lib/audit-wiring.mjs";

const BASE_URL = (process.env.BASE_URL ?? "http://127.0.0.1:3210").replace(/\/$/, "");
const OUT_DIR = process.env.PAYLOAD_AUDIT_DIR ?? "payload-audit";
const kib = (value) => `${(value / 1024).toFixed(1)} KiB`;
// UTF-16 code units are not bytes; the repo already fought that confusion (PE01).
const unit = (metric, value) => metric === "utf16CodeUnits" ? `${(value / 1024).toFixed(1)} Ki units` : kib(value);

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
let appPathRoutes;
let prerenderRoutes;
// The manifests are overridable so the audit can be exercised against fixtures
// in a test without a production build; the defaults are the real build output.
const APP_MANIFEST = process.env.PAYLOAD_APP_MANIFEST ?? ".next/app-path-routes-manifest.json";
const PRERENDER_MANIFEST = process.env.PAYLOAD_PRERENDER_MANIFEST ?? ".next/prerender-manifest.json";
try {
  appPathRoutes = readJson(APP_MANIFEST);
  prerenderRoutes = Object.keys(readJson(PRERENDER_MANIFEST).routes ?? {});
} catch (error) {
  console.error(`Payload audit cannot start: ${error.message}. Run "npm run build" first.`);
  process.exit(2);
}

const plan = discoverRoutes({ appPathRoutes, prerenderRoutes });
const results = [];
for (const entry of plan) {
  const response = await fetch(`${BASE_URL}${entry.route}`);
  if (!response.ok) {
    results.push({ ...entry, status: response.status, verdict: "fail", overruns: [], error: `HTTP ${response.status}` });
    continue;
  }
  const html = await response.text();
  const size = measureHtmlSize(html);
  const { verdict, overruns } = evaluatePayload(size, entry.budget);
  results.push({
    ...entry,
    status: response.status,
    budget: entry.budget,
    ...size,
    ...splitDocument(html),
    cacheControl: response.headers.get("cache-control"),
    verdict,
    overruns,
  });
}

const scripts = readJson("package.json").scripts;
const workflows = readdirSync(".github/workflows")
  .filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))
  .map((name) => ({ name, text: readFileSync(`.github/workflows/${name}`, "utf8") }));
const wiring = wiringInventory({ scripts, workflows });

results.sort((a, b) => (b.utf8Bytes ?? 0) - (a.utf8Bytes ?? 0));
console.log(`Payload budget audit — ${BASE_URL}\n`);
for (const row of results) {
  if (row.error) {
    console.log(`FAIL ${row.route} — ${row.error}`);
    continue;
  }
  const mark = row.verdict === "pass" ? " ok " : row.verdict === "fail" ? "FAIL" : "  · ";
  console.log(`${mark} ${row.route.padEnd(46)} ${String(row.utf16CodeUnits).padStart(7)} u16  ${kib(row.utf8Bytes).padStart(11)}  gzip ${kib(row.gzipBytes).padStart(11)}  flight ${(row.flightShare * 100).toFixed(1)}%  [${row.verdict}]`);
  for (const over of row.overruns) {
    console.log(`       ${over.metric}: ${over.actual} > ${over.limit} (+${over.excess}, ${unit(over.metric, over.excess)} over)`);
  }
}

const failures = results.filter((row) => row.verdict === "fail");
const measuredOnly = results.filter((row) => row.verdict === "measured");
console.log(`\n${results.length} documents: ${results.length - failures.length - measuredOnly.length} within budget, ${failures.length} over budget, ${measuredOnly.length} measured without a declared limit.`);
console.log("\nGate wiring (textual reachability from npm test or a workflow):");
for (const item of wiring) {
  console.log(`  ${item.wired ? "wired  " : "UNWIRED"} ${item.alias.padEnd(22)} ${item.via.join(", ") || "no declared invocation"}`);
}

mkdirSync(OUT_DIR, { recursive: true });
const report = {
  baseUrl: BASE_URL,
  generatedAt: new Date().toISOString(),
  metrics: PAYLOAD_METRICS,
  routes: results,
  wiring,
  totals: { documents: results.length, failures: failures.length, measuredOnly: measuredOnly.length },
};
writeFileSync(`${OUT_DIR}/results.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\nEvidence: ${OUT_DIR}/results.json`);
process.exit(failures.length === 0 ? 0 : 1);
