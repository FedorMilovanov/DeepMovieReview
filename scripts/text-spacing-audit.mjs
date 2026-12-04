/**
 * R57 / D73 — WCAG 1.4.12 text spacing and 1.4.10 reflow, measured per clipper.
 *
 * Why this audit exists: both reflow assertions in the repository ask the
 * document whether it scrolls sideways. `.appShell` has `overflow: clip`, so the
 * answer is always "no" — measured green on 33 route x width combinations while
 * text was being cut off. This audit asks every text run which ancestor clips it
 * and how much of it is unreachable, once with the product's own type scale and
 * once with a reader's 1.4.12 override applied.
 *
 * Coverage comes from the build manifests (the payload audit's own discovery), so
 * a new page family is measured the day it lands. Every measurement plants three
 * controls first: clipped text must be seen, screen-reader-only text and aria-hidden
 * decoration must not be reported as lost content. A blind instrument fails closed.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3212
 *   BASE_URL=http://127.0.0.1:3212 npm run audit:text-spacing
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, firefox, webkit } from "playwright-core";
import { discoverRoutes } from "./lib/payload-budget.mjs";
import { gotoWithLoadDiagnostics } from "./lib/load-diagnostics.mjs";
import { workflowError } from "./lib/audit-report.mjs";
import {
  TEXT_SPACING, textSpacingOverride, collectSpacingClips, spacingViolations,
  verifySpacingControls, plantSpacingControls, removeSpacingControls, stylesheetIntegrity,
} from "./lib/text-spacing.mjs";

const require = createRequire(import.meta.url);
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3212").replace(/\/$/, "");
const engineName = process.env.SPACING_BROWSER ?? "chromium";
const engines = { chromium, firefox, webkit };
const engine = engines[engineName];
assert.ok(engine, `Unknown text-spacing browser ${engineName}`);
const widths = (process.env.SPACING_WIDTHS ?? TEXT_SPACING.widths.join(",")).split(",").map(Number);
const out = process.env.SPACING_AUDIT_DIR ?? "text-spacing-report";
mkdirSync(out, { recursive: true });

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const APP_MANIFEST = process.env.SPACING_APP_MANIFEST ?? ".next/app-path-routes-manifest.json";
const PRERENDER_MANIFEST = process.env.SPACING_PRERENDER_MANIFEST ?? ".next/prerender-manifest.json";
let plan;
try {
  plan = discoverRoutes({
    appPathRoutes: readJson(APP_MANIFEST),
    prerenderRoutes: Object.keys(readJson(PRERENDER_MANIFEST).routes ?? {}),
  });
} catch (error) {
  console.error(`Text-spacing audit cannot start: ${error.message}. Run "npm run build" first.`);
  process.exit(2);
}
const routes = (process.env.SPACING_ROUTES ?? plan.map((entry) => entry.route).join(",")).split(",");

const report = {
  browser: engineName, baseUrl: base, widths, routes,
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  playwright: require("playwright-core/package.json").version,
  spacing: TEXT_SPACING, override: textSpacingOverride(),
  results: [], violations: [], controls: [], failures: [], completed: false,
};
const fail = (message) => {
  report.failures.push(message);
  console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
};

const browser = await engine.launch({
  ...(engineName === "chromium" && process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  ...(engineName === "chromium" ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}),
});
try {
  for (const width of widths) {
    for (const route of routes) {
      const id = `${engineName}-${width}-${route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}`;
      // Reduced motion is requested so entrance transforms cannot move a box
      // between the two censuses; this audit judges layout, not animation.
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "ru-RU", reducedMotion: "reduce" });
      const page = await context.newPage();
      const row = { route, width, id, phases: {} };
      try {
        const response = await gotoWithLoadDiagnostics(page, base + route, { waitUntil: "load", timeout: 60000 });
        assert.ok(response?.ok(), `${route}: HTTP ${response?.status()}`);
        await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => { row.networkidle = "timeout"; });
        await page.evaluate(() => document.fonts.ready);
        // A refused stylesheet is a missing layout, not a passing page.
        const styles = await page.evaluate(stylesheetIntegrity);
        row.stylesheets = styles;
        assert.ok(styles.links > 0, `${route}: no stylesheet link was found; the layout is unmeasured`);
        assert.equal(styles.broken.length, 0, `${route}: unusable stylesheets: ${JSON.stringify(styles.broken)}`);
        await page.waitForFunction(() => document.documentElement.getAnimations({ subtree: true })
          .filter((animation) => animation.playState === "running" && Number.isFinite(animation.effect?.getComputedTiming().endTime)).length === 0,
        null, { timeout: 5000 }).catch(() => {});

        const measure = async (phase) => {
          const census = await page.evaluate(collectSpacingClips, { tolerancePx: TEXT_SPACING.tolerancePx });
          const lost = spacingViolations(census);
          // The instrument proves itself on this page, in this phase, before its
          // silence about the product is allowed to mean anything.
          await page.evaluate(plantSpacingControls);
          const controlCensus = await page.evaluate(collectSpacingClips, { tolerancePx: TEXT_SPACING.tolerancePx });
          verifySpacingControls(controlCensus.rows);
          await page.evaluate(removeSpacingControls);
          report.controls.push({ route, width, phase, detected: true, rows: controlCensus.rows.length });
          row.phases[phase] = {
            measured: census.measured, documentOverflow: census.documentOverflow,
            clipped: census.rows.length, content: lost.length,
            screenReaderOnly: census.rows.filter((entry) => entry.kind === "screenReaderOnly").length,
            decoration: census.rows.filter((entry) => entry.kind === "decoration").length,
            rows: census.rows,
          };
          for (const entry of lost) {
            report.violations.push({ route, width, phase, ...entry });
            fail(`${id} [${phase}]: ${entry.target} loses ${entry.dx}px x ${entry.dy}px inside ${entry.clipper}: "${entry.text.slice(0, 60)}"`);
          }
          return lost.length;
        };

        const baseline = await measure("baseline");
        const styleTag = await page.addStyleTag({ content: textSpacingOverride() });
        await page.evaluate(() => document.fonts.ready);
        const spaced = await measure("textSpacing");
        // The override is a measurement, never a shipped style: leave the DOM as found.
        await styleTag.evaluate((node) => node.remove());
        row.documentBlind = row.phases.baseline.documentOverflow <= 1 && row.phases.textSpacing.documentOverflow <= 1 &&
          baseline + spaced > 0;
        console.log(`${baseline + spaced ? "FAIL" : " ok "} ${route} @${width}: measured=${row.phases.textSpacing.measured}, ` +
          `clipped baseline=${baseline} spacing=${spaced}, docOverflow=${row.phases.baseline.documentOverflow}->${row.phases.textSpacing.documentOverflow}`);
      } catch (error) {
        row.error = String(error?.message ?? error);
        fail(`${id}: ${row.error}`);
      }
      report.results.push(row);
      await context.close();
    }
  }
  report.completed = true;
} finally {
  await browser.close();
}

report.totals = {
  measurements: report.results.length,
  phases: report.results.reduce((sum, row) => sum + Object.keys(row.phases).length, 0),
  contentViolations: report.violations.length,
  controls: report.controls.length,
  documentBlind: report.results.filter((row) => row.documentBlind).length,
  failures: report.failures.length,
};
writeFileSync(`${out}/results.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${report.totals.measurements} measurements (${report.totals.phases} phases): ` +
  `${report.totals.contentViolations} unreachable text runs, ${report.totals.controls} verified controls, ` +
  `${report.totals.documentBlind} invisible to the document-level reflow check, ${report.totals.failures} failures.`);
console.log(`Evidence: ${out}/results.json`);
// An incomplete run is a failure: a crash halfway must never read as a pass.
process.exit(report.completed && report.failures.length === 0 ? 0 : 1);
