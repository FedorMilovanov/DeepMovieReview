/**
 * Deep-link entry contract: a link must finish on its target, and the page must
 * not move under the reader while it happens.
 *
 * Measured on a production build, per entry path and width, cold and warm.
 * The same page entered from the top and entered at a fragment are different
 * products: top entry once measured CLS 0.0192 while fragment entry measured
 * 0.4766, so a gate that only opens pages from the top cannot see this class.
 *
 *   BASE_URL=http://127.0.0.1:3717 node scripts/deep-link-landing-audit.mjs
 *
 * Not covered here: Firefox/WebKit, throttled networks, field data.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { workflowError } from "./lib/audit-report.mjs";

const require = createRequire(import.meta.url);
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const runs = Number(process.env.RUNS ?? 3);
const maxCls = Number(process.env.MAX_CLS ?? 0.02);
const maxDelta = Number(process.env.MAX_LANDING_DELTA ?? 8);
const out = "deep-link-report";

const entries = [
  { name: "article-top", path: "/films/the-truman-show/article?spoilers=major", target: null },
  { name: "article-anchor", path: "/films/the-truman-show/article?spoilers=major#truman-article-bonds", target: "truman-article-bonds" },
  { name: "evidence-anchor", path: "/films/the-truman-show?spoilers=major#evidence-truman-ev-album", target: "evidence-truman-ev-album" },
];
const widths = [390, 1440];

const report = {
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  playwright: require("playwright-core/package.json").version,
  base, runs, thresholds: { maxCls, maxDelta }, results: [], failures: [],
};
mkdirSync(out, { recursive: true });

function failure(message) {
  report.failures.push(message);
  console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
}

const observe = () => {
  window.__cls = 0;
  window.__shifts = [];
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        window.__cls += entry.value;
        window.__shifts.push({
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
    window.__cls = -1;
  }
};

const measure = (target) => {
  const padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const element = target ? document.getElementById(target) : null;
  const rect = element?.getBoundingClientRect() ?? null;
  const margin = element ? Number.parseFloat(getComputedStyle(element).scrollMarginBlockStart) || 0 : 0;
  return {
    cls: Number((window.__cls ?? -1).toFixed(4)),
    landingDelta: rect ? Math.round(rect.top - (padding + margin)) : null,
    shifts: (window.__shifts ?? []).slice().sort((a, b) => b.value - a.value).slice(0, 3),
  };
};

const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  for (const width of widths) {
    for (const entry of entries) {
      for (const mode of ["cold", "warm"]) {
        // A warm context reuses the cache; a cold one pays for every asset. The
        // defect is a race, so both orders have to be measured, not one.
        const shared = mode === "warm" ? await browser.newContext({ viewport: { width, height: 900 } }) : null;
        if (shared) await shared.addInitScript(observe);
        for (let run = 1; run <= runs; run += 1) {
          const context = shared ?? await browser.newContext({ viewport: { width, height: 900 } });
          if (!shared) await context.addInitScript(observe);
          const page = await context.newPage();
          const errors = [];
          page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
          const row = { width, entry: entry.name, mode, run };
          try {
            await page.goto(base + entry.path, { waitUntil: "load", timeout: 45000 });
            await page.waitForTimeout(2800);
            Object.assign(row, await page.evaluate(measure, entry.target));
          } catch (error) {
            row.error = String(error).split("\n")[0];
          }
          row.pageErrors = errors;
          report.results.push(row);
          const label = `${width} ${entry.name} ${mode}#${run}`;
          console.log(`${label.padEnd(40)} cls=${row.cls} delta=${row.landingDelta}`);
          if (row.error) failure(`${label}: navigation failed — ${row.error}`);
          if (errors.length) failure(`${label}: page errors — ${errors.join("; ")}`);
          if (row.cls < 0) failure(`${label}: layout-shift API unavailable`);
          else if (row.cls > maxCls) failure(`${label}: CLS ${row.cls} > ${maxCls} (${JSON.stringify(row.shifts)})`);
          if (row.landingDelta !== null && Math.abs(row.landingDelta) > maxDelta) {
            failure(`${label}: landed ${row.landingDelta}px from the target line (limit ${maxDelta})`);
          }
          await page.close();
          if (!shared) await context.close();
        }
        if (shared) await shared.close();
      }
    }
  }
} finally {
  await browser.close();
}

writeFileSync(`${out}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${report.results.length} runs, ${report.failures.length} failures`);
if (report.failures.length) process.exitCode = 1;
