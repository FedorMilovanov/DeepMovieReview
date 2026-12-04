/**
 * R83 / W59 — база успеха делает провал движка сравнимым.
 *
 * На `c3988b2` один и тот же маршрут статьи с одним и тем же кодом ждал load
 * в трёх движках: Chromium и Firefox прошли, WebKit упал (30 с), нативный
 * Safari упал так же (90 с). Сравнить показания было нечем: диагностика
 * снималась ТОЛЬКО при отказе, поэтому у прошедшего движка не осталось чисел.
 *
 * Этот контроль снимает базу на настоящем сервере своей сборки в Chromium,
 * проходя те же уровни спойлеров, что и mobile-path-audit. Числа те же самые,
 * что публикуются при отказе, — значит сравнение становится возможным.
 *
 * WebKit здесь не установлен, поэтому его база остаётся UNKNOWN и будет
 * получена на хосте. Подменять её chromium-числами нельзя.
 *
 * Запуск: node docs/supermax/AUDITS/evidence/round83/engine-baseline.mjs
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { localBuildId, waitForVerifiedServer } from "../../../../../scripts/lib/build-identity.mjs";
import { gotoWithLoadDiagnostics, loadBaselineSnapshot, resetLoadBaselines, LOAD_BASELINE_LIMIT, LOAD_DIAGNOSTIC_LIMIT } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3920";
const identity = await waitForVerifiedServer(base, { server: { exitCode: null }, expected: localBuildId(), attempts: 8, delayMs: 250 });
if (identity.matches !== true) throw new Error(`Refusing to measure an unverified build: ${identity.reason}`);

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", args: ["--no-sandbox"] });
const rows = [];
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  resetLoadBaselines();
  for (const level of ["none", "minor", "major", "full"]) {
    const url = `${base}/films/the-truman-show/article?spoilers=${level}`;
    await gotoWithLoadDiagnostics(page, url, { waitUntil: "load", baseline: true });
    rows.push({ level, loadFired: true });
  }
  // Переполнение буфера отсекается, а не растёт без предела.
  for (let index = 0; index < LOAD_BASELINE_LIMIT + 3; index++) {
    await gotoWithLoadDiagnostics(page, `${base}/films/the-truman-show/article?spoilers=none`, { waitUntil: "load", baseline: true });
  }
  await context.close();
} finally { await browser.close(); }

const snapshot = loadBaselineSnapshot();
const article = snapshot.filter(entry => entry.route.includes("/article"));
const report = {
  measuredAt: new Date().toISOString(),
  engine: `Chromium ${browser.version()}`,
  engineScope: "Chromium only: WebKit is not installed in this sandbox, so its baseline stays UNKNOWN until the host runs it",
  buildIdentity: identity,
  hostedFailure: { sha: "c3988b2", webkit: { loadFired: false, documentAge: 30007, zeroResponseCount: 13, scripts: { entries: 13, nonZero: 3, zero: 10 } },
    nativeSafari: { loadFired: false, documentAge: 90215, zeroResponseCount: 17, scripts: { entries: 13, nonZero: 0, zero: 13 } } },
  baselineLimit: LOAD_BASELINE_LIMIT,
  failureBudgetUnchanged: LOAD_DIAGNOSTIC_LIMIT,
  entries: snapshot,
  verdicts: {
    everyBaselineLoadFired: article.every(entry => entry.loadFired === true),
    everyBaselineHasSizeCounts: article.every(entry => entry.sizeReportingByKind !== null),
    bufferBounded: snapshot.length === LOAD_BASELINE_LIMIT,
    sameRouteAsHostedFailure: article.every(entry => entry.route.includes("/films/the-truman-show/article")),
    failureBudgetUntouched: LOAD_DIAGNOSTIC_LIMIT === 1200,
  },
};
report.verdict = Object.values(report.verdicts).every(Boolean) ? "SUCCESS_BASELINE_COMPARABLE" : "CONTROL_FAILED";
writeFileSync(new URL("./engine-baseline.json", import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ verdict: report.verdict, verdicts: report.verdicts, engine: report.engine,
  sample: article.slice(0, 2).map(e => ({ route: e.route.slice(-30), loadFired: e.loadFired, zeroResponseCount: e.zeroResponseCount,
    sameOriginEntryCount: e.sameOriginEntryCount, scripts: e.sizeReportingByKind?.scripts })) }, null, 2));
if (report.verdict !== "SUCCESS_BASELINE_COMPARABLE") process.exitCode = 1;
