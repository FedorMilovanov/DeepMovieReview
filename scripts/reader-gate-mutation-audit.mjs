/** Negative controls for shared reader gates against production SSR responses.
 * Mutates only intercepted HTML in isolated no-JS contexts, never product files.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { openReaderAppendix, openReaderCraftWindows } from "./lib/reader-disclosures.mjs";
import { verifyJournalSelection } from "./lib/journal-audit.mjs";

// BASE_URL wins, then argv, then the old default. These scripts used to ignore
// BASE_URL entirely and navigate to a port nothing was serving, which turned
// every check into an error page that "passed" more often than it failed.
const base = (process.env.BASE_URL ?? process.argv[2] ?? "http://127.0.0.1:3219").replace(/\/$/, "");
const directory = process.env.READER_MUTATION_DIR ?? "browser-audit/reader-gate-mutations";
mkdirSync(directory, { recursive: true });
const report = { revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  scope: "intercepted production SSR, not a source-tree mutation or native AT", completed: false, results: [], failures: [] };
const save = () => writeFileSync(`${directory}/report.json`, JSON.stringify(report, null, 2));
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
try {
  for (const mutant of ["baseline", "missing-native-disclosure", "hidden-journal-intro", "leaked-major-chapter", "missing-craft-disclosure", "hidden-context-source"]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 850 }, javaScriptEnabled: false });
    let mutations = 0;
    try {
      if (mutant !== "baseline") await context.route("**/*", async route => {
        if (!route.request().isNavigationRequest()) return route.continue();
        const response = await route.fetch();
        if (!(response.headers()["content-type"] ?? "").includes("text/html")) return route.fulfill({ response });
        const original = await response.text();
        let body = original;
        if (mutant === "missing-native-disclosure") body = body.replace(
          '<details class="sectionShell filmReadingAppendix"', '<div class="sectionShell filmReadingAppendix"');
        if (mutant === "missing-craft-disclosure") body = body.replace(
          '<details id="truman-article-craft-windows"', '<div id="truman-article-craft-windows"');
        if (mutant === "hidden-context-source") body = body.replace(
          "</head>", '<style>.articleContextSources{display:none!important}</style></head>');
        if (mutant === "hidden-journal-intro" && new URL(route.request().url()).pathname === "/") body = body.replace(
          "</head>", '<style>.observatoryIntro{display:none!important}</style></head>');
        if (mutant === "leaked-major-chapter" && new URL(route.request().url()).pathname === "/films/the-truman-show") body = body.replace(
          "</main>", '<section class="articleSection" id="mutation-major-leak">Forbidden MAJOR chapter</section></main>');
        if (body !== original) mutations++;
        await route.fulfill({ response, body });
      });
      const page = await context.newPage();
      let failure;
      try {
        if (["baseline", "missing-native-disclosure"].includes(mutant)) {
          await page.goto(`${base}/films/the-truman-show?spoilers=ending`, { waitUntil: "load" });
          await openReaderAppendix(page);
          assert.ok(await page.locator("#truman-comparison").isVisible());
        }
        if (["baseline", "missing-craft-disclosure", "hidden-context-source"].includes(mutant)) {
          await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "load" });
          await openReaderCraftWindows(page);
          assert.ok(await page.locator("#truman-article-craft-windows .articleTableViewport").isVisible());
          assert.ok(await page.locator(".articleContextSources").first().isVisible(), "contextual source remains visible");
        }
        if (!["missing-native-disclosure", "missing-craft-disclosure", "hidden-context-source"].includes(mutant)) await verifyJournalSelection(page, base);
      } catch (error) { failure = error; }
      if (mutant === "baseline") assert.ifError(failure);
      else {
        assert.ok(mutations > 0, `${mutant}: mutation must actually be applied`);
        assert.ok(failure, `${mutant}: broken product response incorrectly passed the gate`);
        const expected = { "missing-native-disclosure": /appendix must open by keyboard/,
          "missing-craft-disclosure": /craft disclosure must open by keyboard/,
          "hidden-context-source": /contextual source remains visible/,
          "hidden-journal-intro": /journal introduction remains visible/,
          "leaked-major-chapter": /only safe opening chapter is admitted/ }[mutant];
        assert.match(failure.message, expected, `${mutant}: reject for the intended reason, not a transport error`);
      }
      report.results.push({ mutant, mutations, expected: mutant === "baseline" ? "accept" : "reject", rejection: failure?.message ?? null });
      console.log(`PASS negative control: ${mutant}`);
      save();
    } finally { await context.close(); }
  }
  report.completed = true;
} catch (error) { report.failures.push(error.stack); throw error; }
finally { save(); await browser.close(); }
