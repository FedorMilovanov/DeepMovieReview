/**
 * R54 / D66 — the six labs were scanned by no accessibility gate.
 *
 * `accessibility-audit.mjs` (and therefore the dedicated rendered-contrast job,
 * which runs it with A11Y_RENDERED_CONTRAST=true) scans five routes: the home
 * page, the films index, the film card, the article and the making-of. Every lab
 * page carries 27–50 `color-contrast` nodes axe cannot decide — gradients and
 * media behind text — so roughly five hundred contrast decisions were resolved
 * by nothing at all.
 *
 * This audit scans every lab discovered in the source tree, with the same axe
 * contract as the main audit, and resolves the undecided contrast with the
 * product's own rendered pixel assessment. It fails closed: a violation, a failed
 * range, an uncovered range or a tile limit is a failure, never a pass.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3212
 *   BASE_URL=http://127.0.0.1:3212 npm run audit:labs-a11y
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, firefox, webkit } from "playwright-core";
import axe from "axe-core";
import { axeScanOptions, CONTRAST_RULE } from "./lib/axe-contract.mjs";
import { discoverLabs } from "./lib/lab-routes.mjs";
import { renderedContrast, restrictContrastToTargets } from "./lib/rendered-contrast.mjs";
import { gotoWithLoadDiagnostics } from "./lib/load-diagnostics.mjs";
import { workflowError } from "./lib/audit-report.mjs";

const require = createRequire(import.meta.url);
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3212").replace(/\/$/, "");
const engineName = process.env.LABS_BROWSER ?? "chromium";
const engines = { chromium, firefox, webkit };
const engine = engines[engineName];
assert.ok(engine, `Unknown labs audit browser ${engineName}`);
const widths = (process.env.LABS_WIDTHS ?? "1440,390").split(",").map(Number);
const out = process.env.LABS_AUDIT_DIR ?? "labs-a11y-report";
mkdirSync(out, { recursive: true });

const routes = discoverLabs();
const report = {
  browser: engineName, baseUrl: base, widths, routes,
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  axe: axe.version, playwright: require("playwright-core/package.json").version,
  results: [], failures: [],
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
      const id = `${engineName}-${width}-${route.split("/").pop()}`;
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "ru-RU" });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      const row = { route, width, id };
      try {
        const response = await gotoWithLoadDiagnostics(page, base + route, { waitUntil: "load", timeout: 60000 });
        assert.ok(response?.ok(), `${route}: HTTP ${response?.status()}`);
        await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => { row.networkidle = "timeout"; });
        await page.evaluate(() => document.fonts.ready);
        row.headings = await page.locator("main h1").count();
        row.lang = await page.locator("html").getAttribute("lang");
        row.reflow = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
        assert.equal(row.headings, 1, `${route}: one main heading`);
        assert.equal(row.lang, "ru", `${route}: document language`);
        assert.ok(row.reflow, `${route}: page reflow`);
        // Finite entrance animations must settle before colours are sampled;
        // infinite ones are never waited for and styles are never forced.
        await page.waitForFunction(() => document.documentElement.getAnimations({ subtree: true })
          .filter((animation) => animation.playState === "running" && Number.isFinite(animation.effect?.getComputedTiming().endTime)).length === 0,
        null, { timeout: 5000 }).catch(() => {});
        await page.addScriptTag({ content: axe.source });
        const scan = await page.evaluate(async (options) => window.axe.run(document, options), axeScanOptions());
        writeFileSync(`${out}/${id}-axe.json`, JSON.stringify(scan, null, 2));
        row.violations = scan.violations.map((rule) => ({ id: rule.id, impact: rule.impact, nodes: rule.nodes.length }));
        row.incomplete = scan.incomplete.map((rule) => ({ id: rule.id, nodes: rule.nodes.length }));
        for (const rule of scan.violations) {
          fail(`${id}: ${rule.id} (${rule.impact}, ${rule.nodes.length} nodes): ${JSON.stringify(rule.nodes.slice(0, 3).map((node) => node.target))}`);
        }
        const nodes = scan.incomplete.filter((rule) => rule.id === CONTRAST_RULE).flatMap((rule) => rule.nodes);
        row.undecidedContrast = nodes.length;
        if (nodes.length) {
          const assessment = await renderedContrast(page, nodes, `${out}/paint-pairs`, id,
            { restrictToTargetBounds: restrictContrastToTargets("document", false) });
          writeFileSync(`${out}/${id}-rendered.json`, JSON.stringify(assessment, null, 2));
          const failed = assessment.ranges.filter((range) => !range.pass);
          row.rendered = {
            ranges: assessment.ranges.length, failed: failed.length,
            missing: assessment.missing.length, tileLimit: assessment.tileLimit, pass: assessment.pass,
            minimum: assessment.ranges.reduce((min, range) => (Number.isFinite(range.minimum) && range.minimum < min ? range.minimum : min), Infinity),
          };
          if (!assessment.pass) {
            fail(`${id}: rendered contrast requires review: ${failed.length} ranges, ${assessment.missing.length} missing owners, tileLimit=${assessment.tileLimit}; ` +
              JSON.stringify(failed.slice(0, 5).map((range) => ({ minimum: range.minimum, threshold: range.threshold, color: range.color, worstBackground: range.worstBackground, issues: range.issues }))));
          }
        }
        row.pageErrors = pageErrors;
        if (pageErrors.length) fail(`${id}: ${pageErrors.length} uncaught page error(s): ${pageErrors.slice(0, 3).join(" | ")}`);
        console.log(`${row.rendered?.pass === false || row.violations.length ? "FAIL" : " ok "} ${route} @${width}: violations=${row.violations.length}, undecided=${row.undecidedContrast}, ranges=${row.rendered?.ranges ?? 0}, min=${Number.isFinite(row.rendered?.minimum) ? row.rendered.minimum.toFixed(3) : "n/a"}`);
      } catch (error) {
        row.error = String(error?.message ?? error);
        fail(`${id}: ${row.error}`);
      }
      report.results.push(row);
      await context.close();
    }
  }
} finally {
  await browser.close();
}

report.totals = {
  scans: report.results.length,
  violations: report.results.reduce((sum, row) => sum + (row.violations?.length ?? 0), 0),
  undecidedContrast: report.results.reduce((sum, row) => sum + (row.undecidedContrast ?? 0), 0),
  renderedRanges: report.results.reduce((sum, row) => sum + (row.rendered?.ranges ?? 0), 0),
  failures: report.failures.length,
};
writeFileSync(`${out}/results.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${report.totals.scans} scans: ${report.totals.violations} axe violations, ${report.totals.undecidedContrast} undecided contrast nodes resolved into ${report.totals.renderedRanges} measured ranges, ${report.totals.failures} failures.`);
console.log(`Evidence: ${out}/results.json`);
process.exit(report.failures.length === 0 ? 0 : 1);
