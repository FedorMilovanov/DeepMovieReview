/**
 * R72 / W36 — отзыв признака нулевых размеров: что теряется на самом деле.
 *
 * W32 (R69) научил зонд называть держателя по нулевым размерам Resource Timing.
 * W33 (R70) откалибровал признак по странице — и на реальном WebKit он СНОВА
 * солгал: прогон 47032730207 на 0e16fc6, zeroResponseCount 13 при пустом сетевом
 * логе. Две калибровки провалились на единственном движке, который нельзя
 * запустить локально (cdn.playwright.dev недоступен). Третья догадка была бы
 * той же ошибкой, поэтому признак больше НЕ называет держателей вовсе.
 *
 * Этот зонд проверяет цену отзыва на живом Chromium через поставляемую обёртку
 * gotoWithLoadDiagnostics: отменённый лист по-прежнему должен быть НАЗВАН —
 * сетевым логом Playwright, который умел это и до W32.
 *
 * Продукт не меняется. WebKit локально NOT RUN.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { gotoWithLoadDiagnostics } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R72_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r72-retract-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];

async function scenario(name, setup, timeout = 8000) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const response = await page.request.get(`${base}${route}`);
  const html = await response.text();
  const href = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/.exec(html)?.[1] ?? null;
  const target = href ? new URL(href, base).href : null;
  if (setup && target) await setup(page, target);
  let threw = null;
  try {
    await gotoWithLoadDiagnostics(page, `${base}${route}`, { timeout });
  } catch (error) { threw = String(error.message ?? error); }
  await page.waitForTimeout(200);
  // Обёртка кладёт диагностику в ошибку и ОБРЕЗАЕТ её на 3400 знаках, поэтому
  // JSON не разобран целиком: закрытой скобки нет. Читаются только те поля,
  // что физически присутствуют в префиксе. Ничего за обрезом не восстановлено.
  const diagnosticText = threw ? (/Navigation diagnostics \(awaited load\): ([\s\S]*)/.exec(threw)?.[1] ?? null) : null;
  const pick = pattern => diagnosticText ? (new RegExp(pattern).exec(diagnosticText)?.[1] ?? null) : null;
  const live = await page.evaluate((await import("../../../../../scripts/lib/load-diagnostics.mjs")).LOAD_PROBE_EXPRESSION);
  const row = {
    name,
    stylesheet: href ? href.split("/").pop() : null,
    gotoThrew: threw !== null,
    diagnosticPresent: diagnosticText !== null,
    diagnosticTruncated: diagnosticText ? diagnosticText.trimEnd().endsWith("…") : null,
    networkFailedRaw: pick('"failed":(\\[[^\\]]*\\])'),
    inPageSuspectedRaw: pick('"suspected":(\\[[^\\]]*\\])'),
    sizeReporting: pick('"sizeReporting":"([^"]+)"'),
    zeroResponseCount: pick('"zeroResponseCount":(\\d+)'),
    sizeReportingByKindPresent: diagnosticText ? diagnosticText.includes("sizeReportingByKind") : null,
    liveLoadFired: live.loadFired,
    liveSuspected: live.suspected,
    liveZeroResponseCount: live.zeroResponseCount,
    liveSizeReportingByKind: live.sizeReportingByKind,
  };
  rows.push(row);
  console.log(`${name}: threw=${row.gotoThrew} diagnostic=${row.diagnosticPresent} truncated=${row.diagnosticTruncated} failed=${row.networkFailedRaw} suspected=${row.inPageSuspectedRaw} sizeReporting=${row.sizeReporting} liveZeroCount=${row.liveZeroResponseCount} liveSuspected=${JSON.stringify(row.liveSuspected)}`);
  await page.close();
}

await scenario("healthy", null);
await scenario("cancelled", async (page, target) => { await page.route(target, r => r.abort("failed")); });
await scenario("stalled", async (page, target) => { await page.route(target, async () => { await new Promise(r => setTimeout(r, 30000)); }); }, 4000);

await browser.close();

const cancelled = rows.find(r => r.name === "cancelled");
const stalled = rows.find(r => r.name === "stalled");
const healthy = rows.find(r => r.name === "healthy");
const report = {
  base, route, engine: "chromium", webkit: "NOT RUN locally (cdn.playwright.dev unreachable)",
  note: "Chromium fires load even when a stylesheet is aborted, so the cancelled route produces no failure-path diagnostic; its network-log capability is asserted by the W32/W36 unit contract instead. Only fields physically present in the truncated prefix are read.",
  rows,
  // Живой Chromium: отменённый лист виден как НАБЛЮДЕНИЕ, а не как держатель.
  cancelledObservedNotClaimed: cancelled ? cancelled.liveZeroResponseCount >= 1 && !cancelled.liveSuspected.includes("styles") : null,
  // Зависший лист держателем называет счётчик — он от движка не зависит.
  stalledStillNamedByCountHint: stalled?.diagnosticPresent
    ? (stalled.liveSuspected ?? []).includes("styles") : null,
  // W37: дискриминирующее поле доезжает до читателя даже через обрез.
  stalledDiscriminatingFieldSurvivesCut: stalled?.sizeReportingByKindPresent ?? null,
  stalledSizeReportingVisible: stalled?.sizeReporting ?? null,
  healthyReadsNoDiagnostic: healthy?.diagnosticPresent === false,
};
writeFileSync(join(out, "retraction-loses-nothing.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({
  cancelledObservedNotClaimed: report.cancelledObservedNotClaimed,
  stalledStillNamedByCountHint: report.stalledStillNamedByCountHint,
  stalledDiscriminatingFieldSurvivesCut: report.stalledDiscriminatingFieldSurvivesCut,
  stalledSizeReportingVisible: report.stalledSizeReportingVisible,
  healthyReadsNoDiagnostic: report.healthyReadsNoDiagnostic,
}, null, 2));
