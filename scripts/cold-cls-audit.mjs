import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import { fontEnvironmentHint, probeFontEnvironment, probeProductFonts, productFontsHint } from "./lib/font-environment.mjs";

const BASE_URL = process.env.BASE_URL ?? process.env.AUDIT_BASE_URL ?? "http://127.0.0.1:3000";
const OUT_DIR = process.env.COLD_CLS_AUDIT_DIR ?? "cold-cls-audit";
const RUNS = Math.max(1, Number.parseInt(process.env.RUNS ?? "1", 10) || 1);
const FONT_DELAYS = (process.env.FONT_DELAYS ?? "300,700")
  .split(",")
  .map((value) => Number.parseInt(value.trim(), 10))
  .filter((value) => Number.isFinite(value) && value >= 0);
const CONTROL = process.env.CONTROL !== "0";
const MAX_CLS = Number.parseFloat(process.env.MAX_CLS ?? "0.02");

// All seven canonical widths: prototype G measured 0.0145 at 390/768/1440 and
// 0.3343 at 320px on the same build, because narrower columns wrap more lines
// above the anchor and multiply the same per-line glyph delta.
const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

// Both entry paths exist: the canonical film route and the direct /article
// subroute. Test an interior target on each so above-anchor reflow is in scope.
const ENTRIES = [
  { name: "canonical-paragraph", path: "/films/the-truman-show?spoilers=full#truman-article-camera-film", target: "truman-article-camera-film" },
  { name: "article-anchor", path: "/films/the-truman-show/article?spoilers=full#truman-article-bonds", target: "truman-article-bonds" },
];

// Scrolling-reader arm (GM-02 RED.78 / GAUGE §AM10): reader opens the article
// without a hash, scrolls to a mid- or late-article target while self-hosted
// .woff2 subsets are still in flight, and continues reading across the swap.
const SCROLL_TARGETS = [
  { name: "scroll-mid-props", path: "/films/the-truman-show/article?spoilers=full", target: "truman-article-props" },
  { name: "scroll-late-h2", path: "/films/the-truman-show/article?spoilers=full", target: "truman-article-verdict-title" },
];
const SCROLL_AT_MS = Number.parseInt(process.env.SCROLL_AT ?? "1200", 10);
const SCROLL_FONT_DELAY_MS = Number.parseInt(process.env.SCROLL_FONT_DELAY ?? "3000", 10);
const SCROLL_WINDOW_MS = Number.parseInt(process.env.SCROLL_WINDOW ?? "3500", 10);

const OBSERVER_INIT = () => {
  window.__coldCls = { total: 0, entries: [] };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        window.__coldCls.total += entry.value;
        window.__coldCls.entries.push({
          t: Math.round(entry.startTime),
          v: Math.round(entry.value * 10000) / 10000,
          sources: (entry.sources ?? []).slice(0, 4).map((source) => {
            const node = source.node;
            if (!node || node.nodeType !== 1) return "non-element";
            const id = node.id ? `#${node.id}` : "";
            const cls = typeof node.className === "string" && node.className.trim()
              ? `.${node.className.trim().split(/\s+/).slice(0, 2).join(".")}`
              : "";
            return `${node.tagName.toLowerCase()}${id}${cls}`;
          }),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    // Engine without layout-shift support; reported as 0 with empty entries.
  }
};

async function measureOne(browser, { entry, viewport, mode, delayMs, run }) {
  // reducedMotion: 'reduce' matches deep-link-landing-audit's cold-anchor setup
  // would otherwise allow smooth scroll to mask or smear the swap window.
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  let interceptedFonts = 0;

  await context.route("**/*.woff2", async (route) => {
    interceptedFonts += 1;
    if (mode === "abort") {
      await route.abort();
      return;
    }
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    await route.continue();
  });

  const page = await context.newPage();
  await page.addInitScript(OBSERVER_INIT);
  await page.goto(`${BASE_URL}${entry.path}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()));
  // Wait past the longest delay plus two settle frames so late swaps land
  // inside the observed window rather than after teardown.
  await page.waitForTimeout(Math.max(400, delayMs + 250));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

  const measured = await page.evaluate((targetId) => {
    const el = document.getElementById(targetId);
    const top = el ? Math.round(el.getBoundingClientRect().top * 100) / 100 : null;
    return {
      cls: Math.round((window.__coldCls?.total ?? 0) * 10000) / 10000,
      shifts: window.__coldCls?.entries ?? [],
      targetTop: top,
    };
  }, entry.target);

  // Release any still-sleeping route handler before closing the context so a
  // late timer cannot call route.continue() on a disposed target.
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await context.close();
  return {
    entry: entry.name,
    width: viewport.width,
    height: viewport.height,
    mode,
    delayMs: mode === "abort" ? null : delayMs,
    run,
    interceptedFonts,
    ...measured,
  };
}

async function measureScrolling(browser, { target, viewport, run }) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  let interceptedFonts = 0;

  await context.route("**/*.woff2", async (route) => {
    interceptedFonts += 1;
    await new Promise((resolve) => setTimeout(resolve, SCROLL_FONT_DELAY_MS));
    await route.continue();
  });

  const page = await context.newPage();
  await page.addInitScript(OBSERVER_INIT);
  const started = Date.now();
  await page.goto(`${BASE_URL}${target.path}`, { waitUntil: "commit", timeout: 45000 });
  const waitBeforeScroll = SCROLL_AT_MS - (Date.now() - started);
  if (waitBeforeScroll > 0) await page.waitForTimeout(waitBeforeScroll);

  const before = await page.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    el.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
    const rect = el.getBoundingClientRect();
    return {
      scrollY: Math.round(window.scrollY),
      top: Math.round(rect.top * 100) / 100,
      height: Math.round(rect.height * 100) / 100,
    };
  }, target.target);

  const remaining = SCROLL_WINDOW_MS - (Date.now() - started);
  if (remaining > 0) await page.waitForTimeout(remaining);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

  const after = await page.evaluate((id) => {
    const el = document.getElementById(id);
    const rect = el ? el.getBoundingClientRect() : null;
    return {
      cls: Math.round((window.__coldCls?.total ?? 0) * 10000) / 10000,
      shifts: window.__coldCls?.entries ?? [],
      scrollY: Math.round(window.scrollY),
      top: rect ? Math.round(rect.top * 100) / 100 : null,
      height: rect ? Math.round(rect.height * 100) / 100 : null,
    };
  }, target.target);

  await context.unrouteAll({ behavior: "ignoreErrors" });
  await context.close();
  return {
    entry: target.name,
    width: viewport.width,
    height: viewport.height,
    mode: "scrolling-delay",
    delayMs: SCROLL_FONT_DELAY_MS,
    run,
    interceptedFonts,
    cls: after.cls,
    shifts: after.shifts,
    beforeScrollY: before?.scrollY ?? 0,
    afterScrollY: after.scrollY,
    scrollDrift: before ? after.scrollY - before.scrollY : null,
    targetDeparture: before && after.top !== null ? Math.round((after.top - before.top) * 100) / 100 : null,
    heightDelta: before && after.height !== null ? Math.round((after.height - before.height) * 100) / 100 : null,
  };
}

await mkdir(OUT_DIR, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const rows = [];
const failures = [];
let fontEnvironment = null;
let productFonts = null;

try {
  fontEnvironment = await probeFontEnvironment(browser);
  console.log(`font environment: ${fontEnvironment.verdict} (serif=${fontEnvironment.serif}, monospace=${fontEnvironment.monospace}, absent=${fontEnvironment.absent})`);
  if (fontEnvironment.degenerate && process.env.ALLOW_DEGENERATE_FONTS !== "1") {
    failures.push(fontEnvironmentHint(fontEnvironment));
  } else {
    const declaredFamilies = (process.env.DECLARED_FONTS ?? "Inter Variable,Oswald Variable,JetBrains Mono Variable")
      .split(",").map((name) => name.trim()).filter(Boolean);
    productFonts = await probeProductFonts(browser, `${BASE_URL}${ENTRIES[0].path}`, declaredFamilies);
    console.log(`product fonts: ${productFonts.declared.map((entry) => `${entry.name}=${entry.width}`).join(", ")}; unregistered=${productFonts.absent}; woff2=${productFonts.woff2.length} all200=${productFonts.woff2Ok}`);
    if (!productFonts.ok && process.env.ALLOW_DEGENERATE_FONTS !== "1") {
      failures.push(productFontsHint(productFonts));
    }
  }

  if (failures.length === 0) {
    for (const entry of ENTRIES) {
      for (const viewport of VIEWPORTS) {
        for (let run = 1; run <= RUNS; run += 1) {
          let abortRow = null;
          if (CONTROL) {
            abortRow = await measureOne(browser, { entry, viewport, mode: "abort", delayMs: 0, run });
            rows.push(abortRow);
          }
          for (const delayMs of FONT_DELAYS) {
            const row = await measureOne(browser, { entry, viewport, mode: "delay", delayMs, run });
            if (abortRow) {
              row.abortCls = abortRow.cls;
              row.fontDeltaCls = Math.round(Math.max(0, row.cls - abortRow.cls) * 10000) / 10000;
              row.fontShare = row.cls > 0 ? Math.round((row.fontDeltaCls / row.cls) * 1000) / 1000 : 0;
            }
            rows.push(row);
            if (row.interceptedFonts === 0) {
              failures.push(`${entry.name} ${viewport.width}x${viewport.height} ${delayMs}ms#${run}: 0 woff2 requests intercepted`);
            }
            if (row.cls > MAX_CLS) {
              const attribution = abortRow
                ? ` (abort=${abortRow.cls}, fontDelta=${row.fontDeltaCls}, fontShare=${row.fontShare})`
                : "";
              const topSource = row.shifts[0]?.sources?.join(",") || "no-source";
              failures.push(
                `${entry.name} ${viewport.width}x${viewport.height} ${delayMs}ms#${run}: CLS ${row.cls} > ${MAX_CLS}${attribution} [${topSource}]`,
              );
            }
          }
        }
      }
    }
    for (const target of SCROLL_TARGETS) {
      for (const viewport of VIEWPORTS) {
        for (let run = 1; run <= RUNS; run += 1) {
          const row = await measureScrolling(browser, { target, viewport, run });
          rows.push(row);
          if (row.interceptedFonts === 0) {
            failures.push(`${target.name} ${viewport.width}x${viewport.height}#${run}: 0 woff2 requests intercepted`);
          }
          if (!(row.beforeScrollY > 0)) {
            failures.push(`${target.name} ${viewport.width}x${viewport.height}#${run}: scrollIntoView did not move scrollY (${row.beforeScrollY})`);
          }
          if (row.cls > MAX_CLS) {
            const topSource = row.shifts[0]?.sources?.join(",") || "no-source";
            failures.push(
              `${target.name} ${viewport.width}x${viewport.height}#${run}: CLS ${row.cls} > ${MAX_CLS} (scrollDrift=${row.scrollDrift}, targetDep=${row.targetDeparture}) [${topSource}]`,
            );
          }
        }
      }
    }
  }
} finally {
  await browser.close();
}

const delayRows = rows.filter((row) => row.mode === "delay" || row.mode === "scrolling-delay");
const worst = delayRows.reduce((acc, row) => (!acc || row.cls > acc.cls ? row : acc), null);
const summary = {
  baseUrl: BASE_URL,
  maxClsBudget: MAX_CLS,
  runs: RUNS,
  fontDelaysMs: FONT_DELAYS,
  controlAbortEnabled: CONTROL,
  fontEnvironment,
  productFonts,
  totalDelayedChecks: delayRows.length,
  failedChecks: failures.length,
  worstDelayed: worst
    ? { entry: worst.entry, width: worst.width, delayMs: worst.delayMs, cls: worst.cls, abortCls: worst.abortCls ?? null, fontShare: worst.fontShare ?? null }
    : null,
  failures,
  rows,
};

await writeFile(path.join(OUT_DIR, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(
  `Cold CLS audit: ${delayRows.length} delayed-font checks across ${VIEWPORTS.length} widths, ` +
    `worst=${worst ? `${worst.cls} (${worst.entry} @ ${worst.width}px, ${worst.delayMs}ms)` : "n/a"}, ` +
    `${failures.length} failure(s) (budget <= ${MAX_CLS}).`,
);
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
