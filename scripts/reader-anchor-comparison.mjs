/** Diagnostic, not a retry-to-green gate. Retains every cold-font observation. */
import { chromiumExecutable } from "./lib/chromium-exe.mjs";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { anchorSamplesWithinTolerance, assessAnchorSamples, anchorComparisonSettings } from "./lib/reader-anchor-samples.mjs";

const [baseline, candidate] = process.argv.slice(2);
assert.ok(baseline && candidate, "Usage: node scripts/reader-anchor-comparison.mjs BASELINE_URL CANDIDATE_URL");
for (const url of [baseline, candidate]) assert.ok(["http:", "https:"].includes(new URL(url).protocol));
const settings = anchorComparisonSettings();
const { rounds, widths, fontDelayMs, cpuRate } = settings;
const directory = process.env.ANCHOR_COMPARISON_DIR ?? "browser-audit/anchor-comparison";
mkdirSync(directory, { recursive: true });
const report = { baseline, candidate, ...settings, tolerancePx: 3, completed: false, results: [], errors: [] };
const save = () => writeFileSync(`${directory}/report.json`, JSON.stringify(report, null, 2));
const browser = await chromium.launch({ executablePath: chromiumExecutable(), args: ["--no-sandbox"] });
save();
try {
  for (let round = 1; round <= rounds; round++) {
    for (const width of widths) {
      // Alternate order to avoid always giving the same server the colder host.
      const variants = round % 2 ? [["baseline", baseline], ["candidate", candidate]] : [["candidate", candidate], ["baseline", baseline]];
      for (const [variant, base] of variants) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
        let delayedFonts = 0;
        try {
          await context.route("**/*.woff2", async route => {
            delayedFonts++;
            await new Promise(resolve => setTimeout(resolve, fontDelayMs));
            await route.continue();
          });
          const page = await context.newPage();
          const cdp = await context.newCDPSession(page);
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
          const target = "truman-article-camera-film";
          const response = await page.goto(`${base.replace(/\/$/, "")}/films/the-truman-show?spoilers=full#${target}`, { waitUntil: "load" });
          assert.equal(response.status(), 200);
          const beforeFontWait = await page.locator(`#${target}`).evaluate(element => ({
            top: element.getBoundingClientRect().top, scrollY, fonts: document.fonts.status,
          }));
          await page.evaluate(() => document.fonts.ready);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          assert.ok(delayedFonts > 0, "actual fonts must be delayed");
          const samples = [];
          for (const delayMs of [0, 250, 750]) {
            if (delayMs) await page.waitForTimeout(delayMs);
            samples.push(await page.locator(`#${target}`).evaluate((element, delayMs) => ({
              delayMs, top: element.getBoundingClientRect().top, scrollY,
              expected: parseFloat(getComputedStyle(element).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
              fonts: document.fonts.status,
            }), delayMs));
          }
          report.results.push({ round, width, variant, delayedFonts, beforeFontWait, samples,
            initialPass: anchorSamplesWithinTolerance(samples.slice(0, 1), report.tolerancePx),
            ...assessAnchorSamples(samples, report.tolerancePx) });
          save();
        } finally { await context.close(); }
      }
    }
  }
  report.completed = true;
} catch (error) { report.errors.push(error.stack); throw error; }
finally { save(); await browser.close(); }
const failures = report.results.filter(result => !result.pass);
console.log(JSON.stringify({ completed: report.completed, cases: report.results.length,
  failures: failures.map(({ round, width, variant, geometryPass, fontsLoaded, samples }) =>
    ({ round, width, variant, geometryPass, fontsLoaded, samples })) }, null, 2));
if (failures.length) process.exitCode = 1;
