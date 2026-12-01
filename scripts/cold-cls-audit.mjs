/**
 * Cold font-swap stability contract: the article must not move under the reader
 * while the web fonts arrive.
 *
 * Why a separate gate. deep-link-landing-audit opens pages without reducedMotion
 * and waits 2800ms, so a smooth arrival hides the shift; canonical-reader-audit
 * checks where the target ended up, not how much the page moved getting there.
 * Neither one gates layout shift under delayed fonts. Measured on РЕД.75:
 * deep-link 36/0 green while the same article under +300ms woff2 summed
 * layout-shift 0.2373-0.3406 — 9 of 9 runs over a 0.02 budget.
 *
 * Attribution. Every configuration is also run with woff2 aborted. The aborted
 * run is the non-font remainder (native details expansion, hydration handover);
 * the difference is the font-attributable share. Without that control a red gate
 * cannot say which of the two causes it caught.
 *
 *   BASE_URL=http://127.0.0.1:3210 node scripts/cold-cls-audit.mjs
 *   RUNS=3 FONT_DELAYS=300,700 MAX_CLS=0.02 CONTROL=1
 *
 * Not covered here: Firefox/WebKit, real devices, field CLS, throttled CPU.
 * The delay is applied per woff2 request, so it models a slow font path, not a
 * slow network as a whole.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { workflowError } from "./lib/audit-report.mjs";

const require = createRequire(import.meta.url);
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3210").replace(/\/$/, "");
const runs = Number(process.env.RUNS ?? 3);
const maxCls = Number(process.env.MAX_CLS ?? 0.02);
const tailMs = Number(process.env.TAIL_MS ?? 2500);
const control = (process.env.CONTROL ?? "1") !== "0";
const delays = (process.env.FONT_DELAYS ?? "300,700")
  .split(",")
  .map(value => Number(value.trim()))
  .filter(value => Number.isFinite(value) && value > 0);
const out = process.env.COLD_CLS_AUDIT_DIR ?? "cold-cls-report";

// Same seven widths as canonical-reader-audit. A narrower set is not a cheaper
// version of this gate, it is a different gate: prototype G measured 0.0145 at
// 390/768/1440 and 0.3343 at 320px on the same build.
const widths = (process.env.WIDTHS
  ? process.env.WIDTHS.split(",").map(pair => pair.split("x").map(Number))
  : [[320, 568], [390, 844], [430, 932], [768, 1024], [1280, 800], [1440, 900], [1920, 1080]]);
const entries = [
  { name: "canonical-paragraph", path: "/films/the-truman-show?spoilers=full#truman-article-camera-film", target: "truman-article-camera-film" },
  { name: "article-anchor", path: "/films/the-truman-show?spoilers=major#truman-article-bonds", target: "truman-article-bonds" },
];

const report = {
  // When one harness audits several trees, `revision` of the harness repo is not
  // the revision under test. Label the audited tree explicitly instead of
  // letting the report imply it (GAUGE §AI.2, harness comparability).
  revision: process.env.AUDITED_REVISION ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  harnessRevision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  playwright: require("playwright-core/package.json").version,
  base, runs, tailMs, delays, widths,
  thresholds: { maxCls },
  results: [], failures: [],
};
mkdirSync(out, { recursive: true });

function failure(message) {
  report.failures.push(message);
  console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
}

function checkpoint() {
  writeFileSync(`${out}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
}
checkpoint();

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

async function measure(entry, width, height, fontDelayMs, run, mode) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  let fontRequests = 0;
  const pageErrors = [];
  try {
    await context.route("**/*.woff2", async route => {
      fontRequests++;
      if (mode === "abort") return route.abort();
      await new Promise(resolve => setTimeout(resolve, fontDelayMs));
      return route.continue();
    });
    const page = await context.newPage();
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.addInitScript(() => {
      window.__cls = 0;
      window.__clsAtGate = null;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    const response = await page.goto(`${base}${entry.path}`, { waitUntil: "load" });
    const status = response?.status() ?? 0;
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const atGate = await page.evaluate(id => {
      const element = document.getElementById(id);
      const expected = element
        ? parseFloat(getComputedStyle(element).scrollMarginBlockStart)
          + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
        : null;
      return {
        cls: window.__cls,
        delta: element ? element.getBoundingClientRect().top - expected : null,
      };
    }, entry.target);
    await page.waitForTimeout(tailMs);
    const finalCls = await page.evaluate(() => window.__cls);
    const row = {
      entry: entry.name, width, height, fontDelayMs, run, mode, status, fontRequests,
      clsAtGate: +atGate.cls.toFixed(4),
      cls: +finalCls.toFixed(4),
      landingDelta: atGate.delta === null ? null : +atGate.delta.toFixed(4),
      pageErrors,
    };
    report.results.push(row);
    const label = `${entry.name} ${width}px ${mode === "abort" ? "abort" : `+${fontDelayMs}ms`} run ${run}`;
    if (status !== 200) failure(`${label}: HTTP ${status}`);
    if (fontRequests === 0) failure(`${label}: no woff2 requests intercepted, the cold path was not exercised`);
    if (pageErrors.length) failure(`${label}: pageerror ${pageErrors.join("; ")}`);
    if (mode !== "abort" && row.cls > maxCls) {
      failure(`${label}: cold CLS ${row.cls} > ${maxCls}`);
    }
    checkpoint();
    return row;
  } finally {
    await context.close();
  }
}

try {
  for (const entry of entries) {
    for (const [width, height] of widths) {
      for (const fontDelayMs of delays) {
        for (let run = 1; run <= runs; run++) {
          const delayed = await measure(entry, width, height, fontDelayMs, run, "delay");
          if (!control) continue;
          const aborted = await measure(entry, width, height, fontDelayMs, run, "abort");
          const share = +(delayed.cls - aborted.cls).toFixed(4);
          report.results.push({
            entry: entry.name, width, fontDelayMs, run, mode: "attribution",
            fontAttributableCls: share,
            nonFontRemainderCls: aborted.cls,
            fontSharePercent: delayed.cls > 0 ? +((share / delayed.cls) * 100).toFixed(1) : null,
          });
          checkpoint();
        }
      }
    }
  }
} finally {
  await browser.close();
}

const measured = report.results.filter(row => row.mode === "delay");
const worst = measured.reduce((max, row) => Math.max(max, row.cls), 0);
console.log(`\n${measured.length} cold runs, ${report.failures.length} failures, worst cold CLS ${worst} (budget ${maxCls})`);
for (const row of report.results.filter(entry => entry.mode === "attribution")) {
  console.log(`  ${row.entry} ${row.width}px +${row.fontDelayMs}ms run ${row.run}: font ${row.fontAttributableCls} / non-font ${row.nonFontRemainderCls} (${row.fontSharePercent}% font)`);
}
if (report.failures.length) process.exitCode = 1;
