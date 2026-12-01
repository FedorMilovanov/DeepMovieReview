/**
 * Route stability: every published route must hold still, entering and reading.
 *
 * Entry-only measurement on one page is not coverage. A pre-hydration notice on
 * the film index owned 53px of text plus margins and was deleted at hydration,
 * lifting the whole list by 92px (CLS 0.0399 at 390) — invisible to a gate that
 * only opened the article. This walks every route at both reader widths, then
 * scrolls the page the way a reader does, and reports the two phases separately.
 *
 *   BASE_URL=http://127.0.0.1:3717 node scripts/route-stability-audit.mjs
 *
 * Not covered here: Firefox/WebKit, throttled networks, field data, INP.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { workflowError } from "./lib/audit-report.mjs";

const require = createRequire(import.meta.url);
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const maxCls = Number(process.env.MAX_CLS ?? 0.02);
const out = "route-stability-report";

const routes = [
  "/", "/films", "/methodology",
  "/films/the-truman-show?spoilers=major",
  "/films/the-truman-show/article?spoilers=major",
  "/films/the-truman-show/making",
  // РЕД.73 — this tree publishes two reader routes MAIN does not have; the norm
  // is "every published route", so coverage is extended, not narrowed.
  "/films/the-truman-show/dive?spoilers=major",
  "/films/the-truman-show/study/kitchen?spoilers=major",
  // РЕД.73 — the comparison section only exists at ENDING/FULL. Sweeping only
  // spoilers=major hid the one real offender on this tree, so the full-spoiler
  // reader path is covered too.
  "/films/the-truman-show?spoilers=full",
  "/films/the-truman-show/dive?spoilers=full",
  "/films/the-truman-show/study/kitchen?spoilers=full",
  "/labs/living-frame", "/labs/moral-lens", "/labs/narrative-permission",
  "/labs/relationship-observatory", "/labs/scene-autopsy", "/labs/six-lenses",
];
const widths = [390, 1440];

const report = {
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  playwright: require("playwright-core/package.json").version,
  base, thresholds: { maxCls }, results: [], failures: [],
};
mkdirSync(out, { recursive: true });

function failure(message) {
  report.failures.push(message);
  console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
}

const observe = () => {
  window.__phase = "entry";
  window.__cls = { entry: 0, reading: 0 };
  window.__shifts = [];
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        window.__cls[window.__phase] += entry.value;
        window.__shifts.push({
          phase: window.__phase,
          value: Number(entry.value.toFixed(4)),
          startTime: Math.round(entry.startTime),
          sources: (entry.sources ?? []).slice(0, 2).map((source) => {
            const node = source.node;
            const element = node?.nodeType === 1 ? node : node?.parentElement;
            if (!element) return "unknown";
            const classes = typeof element.className === "string" ? element.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
            return element.tagName + (element.id ? `#${element.id}` : "") + (classes ? `.${classes}` : "");
          }),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    window.__cls = null;
  }
};

const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  for (const width of widths) {
    for (const route of routes) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      await context.addInitScript(observe);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      const row = { width, route };
      const label = `${width} ${route}`;
      try {
        await page.goto(base + route, { waitUntil: "load", timeout: 45000 });
        await page.waitForTimeout(2600);
        row.entry = await page.evaluate(() => Number((window.__cls?.entry ?? -1).toFixed(4)));
        await page.evaluate(() => { window.__phase = "reading"; });
        for (let step = 1; step <= 10; step += 1) {
          await page.evaluate((fraction) => window.scrollTo({ top: document.documentElement.scrollHeight * fraction, behavior: "instant" }), step / 10);
          await page.waitForTimeout(220);
        }
        await page.waitForTimeout(600);
        row.reading = await page.evaluate(() => Number((window.__cls?.reading ?? -1).toFixed(4)));
        row.shifts = await page.evaluate(() => (window.__shifts ?? []).slice().sort((a, b) => b.value - a.value).slice(0, 3));
      } catch (error) {
        row.error = String(error).split("\n")[0];
      }
      row.pageErrors = errors;
      report.results.push(row);
      console.log(`${label.padEnd(52)} entry=${row.entry} reading=${row.reading}`);
      if (row.error) failure(`${label}: navigation failed — ${row.error}`);
      if (errors.length) failure(`${label}: page errors — ${errors.join("; ")}`);
      for (const phase of ["entry", "reading"]) {
        const value = row[phase];
        if (value === undefined) continue;
        if (value < 0) failure(`${label}: layout-shift API unavailable`);
        else if (value > maxCls) failure(`${label}: ${phase} CLS ${value} > ${maxCls} (${JSON.stringify(row.shifts)})`);
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}

writeFileSync(`${out}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${report.results.length} route/width pairs, ${report.failures.length} failures`);
if (report.failures.length) process.exitCode = 1;
