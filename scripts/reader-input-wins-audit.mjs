/**
 * Reader-input contract for the deep-link hold (docs/09 §37): the reader's own
 * input ends the hold at once, their position is never dragged back, and the
 * page's scroll-behavior is restored for ordinary in-page navigation.
 *
 * РЕД.74: this replaces the VM-mocked half of the retired SSR-bootstrap test.
 * The guarantee is now measured in a real browser against the single scroll
 * owner (src/components/reader-initial-anchor.tsx), not a mock of the script.
 *
 *   BASE_URL=http://127.0.0.1:3717 CHROME_BIN=/path/to/chromium RUNS=3 \
 *     node scripts/reader-input-wins-audit.mjs
 *
 * Each run waits until the landing has actually happened (the hold is active,
 * target on its line), then delivers one input class. After the hold's full
 * settle window the position must be the reader's, not the target's.
 *
 * Not covered here: Firefox/WebKit, throttled networks, field data, and input
 * delivered BEFORE hydration installs the listeners — that window is inherent
 * to a client-only hold and is stated as a boundary, not gated.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { workflowError } from "./lib/audit-report.mjs";

const require = createRequire(import.meta.url);
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const runs = Number(process.env.RUNS ?? 3);
const maxPullback = Number(process.env.MAX_PULLBACK ?? 2);
const out = "reader-input-report";

const entry = { path: "/films/the-truman-show/article?spoilers=major#truman-article-bonds", target: "truman-article-bonds" };
const widths = [390, 1440];
const inputs = ["wheel", "keydown", "pointerdown", "touchstart"];
// Longer than the hold's SETTLE_MS (2500): if the hold were still alive it
// would have re-asserted the target line by the time we look.
const observeMs = 2600;

const report = {
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  playwright: require("playwright-core/package.json").version,
  base, runs, thresholds: { maxPullback, observeMs }, results: [], failures: [],
};
mkdirSync(out, { recursive: true });

function failure(message) {
  report.failures.push(message);
  console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
}

const landingDelta = (target) => {
  const padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const element = document.getElementById(target);
  if (!element) return null;
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginBlockStart) || 0;
  return Math.round(element.getBoundingClientRect().top - (padding + margin));
};

const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  for (const width of widths) {
    for (const input of inputs) {
      for (let run = 1; run <= runs; run += 1) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: input === "touchstart" });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
        const row = { width, input, run };
        try {
          await page.goto(base + entry.path, { waitUntil: "load", timeout: 45000 });
          // Wait until the hold has demonstrably landed: input before landing
          // would make this run vacuous.
          let delta = null;
          for (let i = 0; i < 40; i += 1) {
            delta = await page.evaluate(landingDelta, entry.target);
            if (delta !== null && Math.abs(delta) <= 8) break;
            await page.waitForTimeout(100);
          }
          row.landingDeltaBeforeInput = delta;
          if (delta === null || Math.abs(delta) > 8) {
            failure(`${width} ${input}#${run}: hold never landed (delta=${delta}) — run would be vacuous`);
          }
          row.landedY = await page.evaluate(() => Math.round(window.scrollY));
          if (input === "wheel") await page.mouse.wheel(0, 300);
          else if (input === "keydown") await page.keyboard.press("PageDown");
          else if (input === "pointerdown") await page.mouse.click(10, 300);
          else await page.touchscreen.tap(10, 300);
          // Click/tap stop the hold without scrolling; move the reader to a
          // distinctive position the hold would disagree with.
          if (input === "pointerdown" || input === "touchstart") {
            await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
          }
          // The reader's own input scrolls SMOOTHLY once the hold hands the
          // behavior back: reading scrollY immediately would catch the animation
          // mid-flight and blame the hold for the reader's own movement. Wait
          // until the position stops changing, then watch for a pull-back.
          let previous = -1;
          for (let i = 0; i < 20; i += 1) {
            await page.waitForTimeout(100);
            const y = await page.evaluate(() => Math.round(window.scrollY));
            if (y === previous) break;
            previous = y;
          }
          row.settledY = previous;
          if (Math.abs(row.settledY - row.landedY) <= 50) {
            failure(`${width} ${input}#${run}: reader never moved away from the target (settled=${row.settledY}, landed=${row.landedY}) — run would be vacuous`);
          }
          await page.waitForTimeout(observeMs);
          Object.assign(row, await page.evaluate(() => ({
            finalY: Math.round(window.scrollY),
            scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
          })));
        } catch (error) {
          row.error = String(error).split("\n")[0];
        }
        row.pageErrors = errors;
        report.results.push(row);
        const label = `${width} ${input}#${run}`;
        console.log(`${label.padEnd(28)} settled=${row.settledY} final=${row.finalY} behavior=${row.scrollBehavior}`);
        if (row.error) failure(`${label}: navigation failed — ${row.error}`);
        if (errors.length) failure(`${label}: page errors — ${errors.join("; ")}`);
        if (row.settledY !== undefined && Math.abs(row.finalY - row.settledY) > maxPullback) {
          failure(`${label}: hold dragged the reader ${row.finalY - row.settledY}px after their input settled (limit ${maxPullback})`);
        }
        // base.css gives html scroll-behavior: smooth; the hold borrows it and
        // must hand it back, or ordinary outline navigation turns into jumps.
        if (row.scrollBehavior !== undefined && row.scrollBehavior !== "smooth") {
          failure(`${label}: scroll-behavior left at "${row.scrollBehavior}", expected "smooth"`);
        }
        await page.close();
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

writeFileSync(`${out}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${report.results.length} runs, ${report.failures.length} failures`);
if (report.failures.length) process.exitCode = 1;
