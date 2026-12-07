#!/usr/bin/env node
/**
 * responsive-motion-grid — PRISM-43849a52 assignment check:
 * responsive edge widths x default/reduced motion, in one reproducible run.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3223 CHROMIUM_PATH=/path/to/chrome \
 *     node responsive-motion-grid.mjs [outDir]
 *
 * For every page x width x motion-mode cell it asserts:
 *   1. no horizontal overflow (scrollWidth <= innerWidth),
 *   2. the reduced-motion state matches the emulated preference
 *      (documentElement.dataset.reducedMotion === "true"|"false"),
 *   3. page finished rendering (h1 present).
 * Default motion additionally asserts animations are allowed to run
 * (data-reduced-motion is "false"), reduced asserts the product honours
 * "reduce". Edge widths cover the 320 floor, 360 small, 390 mobile, the
 * 719/720 breakpoint boundary and 768/1440 desktops.
 *
 * Emits verdicts.json plus at most 4 witness screenshots per run.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { chromiumExecutable } from "../../../../scripts/lib/chromium-exe.mjs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3223";
const OUT = process.argv[2] || "responsive-motion-grid-evidence";
const PAGES = ["/", "/films", "/films/the-truman-show", "/methodology"];
const WIDTHS = [320, 360, 390, 719, 720, 768, 1440];
const MODES = [
  { name: "default", reducedMotion: "no-preference", expect: "false" },
  { name: "reduced", reducedMotion: "reduce", expect: "true" },
];
const HEIGHTS = { 320: 640, 360: 740, 390: 844, 719: 900, 720: 900, 768: 1024, 1440: 900 };

mkdirSync(OUT, { recursive: true });
const exe = chromiumExecutable({ preferred: "CHROMIUM_PATH" });
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--no-sandbox"] });
const results = [];
let failCount = 0;

for (const mode of MODES) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: mode.reducedMotion,
  });
  await context.addInitScript(() => {
    window.__gridAnimations = [];
    const original = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      window.__gridAnimations.push("called");
      return original.apply(this, args);
    };
  });
  const page = await context.newPage();
  for (const path of PAGES) {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHTS[width] });
      await page.goto(BASE + path, { waitUntil: "load" });
      await page.waitForTimeout(250);
      const state = await page.evaluate(() => ({
        overflow: document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth,
        scrollWidth: document.scrollingElement.scrollWidth,
        clientWidth: document.scrollingElement.clientWidth,
        reducedMotion: document.documentElement.dataset.reducedMotion ?? null,
        hasH1: Boolean(document.querySelector("h1")),
      }));
      const ok =
        !state.overflow &&
        state.hasH1 &&
        state.reducedMotion === mode.expect;
      if (!ok) failCount++;
      results.push({ mode: mode.name, path, width, ok, ...state });
      console.log(`${ok ? "PASS" : "FAIL"} ${mode.name} ${path} @${width} overflow=${state.overflow} rm=${state.reducedMotion}`);
    }
  }
  const witnessName = `${mode.name}-home-320`;
  await page.setViewportSize({ width: 320, height: HEIGHTS[320] });
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, witnessName + ".png") });
  const witnessWide = `${mode.name}-films-720`;
  await page.setViewportSize({ width: 720, height: HEIGHTS[720] });
  await page.goto(BASE + "/films", { waitUntil: "load" });
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, witnessWide + ".png") });
  await context.close();
}

await browser.close();
writeFileSync(
  join(OUT, "verdicts.json"),
  JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), cells: results.length, failCount, results }, null, 2),
);
console.log(`GRID: ${results.length} cells, ${failCount} fail`);
process.exit(failCount === 0 ? 0 : 1);
