/**
 * R70 / W33 — калиброванный признак на живом Chromium, точным выражением зонда.
 *
 * W32 дал ЛОЖНОПОЛОЖИТЕЛЬНОЕ на настоящем WebKit (CI 47025851304 на 23210bc):
 * сетевой лог пуст, а названы пять держателей. Признак измерен только на
 * Chromium и перенесён в общий зонд без калибровки. Здесь проверяется ИМЕННО
 * поставляемое выражение, а не его пересказ.
 *
 * Продукт не меняется. WebKit локально нет — его форма закреплена в тесте W33
 * по точному записанному грузу CI.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { LOAD_PROBE_EXPRESSION } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R70_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r70-calib-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];

async function scenario(name, setup, timeout) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const response = await page.request.get(`${base}${route}`);
  const html = await response.text();
  const href = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/.exec(html)?.[1] ?? null;
  const target = href ? new URL(href, base).href : null;
  if (setup && target) await setup(page, target);
  try { await page.goto(`${base}${route}`, { waitUntil: "load", timeout }); } catch { /* отказ ожидаем */ }
  await page.waitForTimeout(250);
  const probe = await page.evaluate(LOAD_PROBE_EXPRESSION);
  const row = {
    name, stylesheet: href ? href.split("/").pop() : null,
    sizeReporting: probe.sizeReporting, loadFired: probe.loadFired,
    countSuspected: probe.countSuspected, suspected: probe.suspected,
    zeroResponseCount: probe.zeroResponseCount, sameOriginEntryCount: probe.sameOriginEntryCount,
    zeroResponse: probe.zeroResponse,
  };
  rows.push(row);
  console.log(`${name}: sizeReporting=${row.sizeReporting} loadFired=${row.loadFired} countSuspected=${JSON.stringify(row.countSuspected)} suspected=${JSON.stringify(row.suspected)} zeroCount=${row.zeroResponseCount}/${row.sameOriginEntryCount}`);
  await page.close();
}

await scenario("healthy", null, 30000);
await scenario("cancelled", (page, target) => page.route(target, r => r.abort("failed")), 8000);
await scenario("empty-200", (page, target) => page.route(target, r => r.fulfill({ status: 200, contentType: "text/css", body: "" })), 8000);
await scenario("http-500", (page, target) => page.route(target, r => r.fulfill({ status: 500, body: "" })), 8000);
await scenario("stalled", (page, target) => page.route(target, () => {}), 8000);

const healthy = rows.find(r => r.name === "healthy");
const cancelled = rows.find(r => r.name === "cancelled");
const report = {
  baseUrl: base, route, outDir: out, browser: browser.version(), rows,
  chromiumCalibrates: healthy?.sizeReporting === "populated",
  healthyNamesNothing: healthy ? healthy.suspected.length === 0 && healthy.zeroResponseCount === 0 : null,
  // W34: на Chromium отменённый лист НЕ блокирует load, поэтому держателем он
  // не называется — но наблюдение о отказе обязано остаться.
  cancelledStillObserved: cancelled ? cancelled.zeroResponseCount >= 1 : null,
  cancelledNotClaimedAsHolderWhenLoadFired: cancelled && cancelled.loadFired === true ? cancelled.suspected.length === 0 : null,
  stalledNamedAsHolder: rows.find(r => r.name === "stalled")?.suspected.includes("styles") ?? null,
  empty200NotNamed: rows.find(r => r.name === "empty-200")?.zeroResponseCount === 0,
  http500NotNamedBySizeSignal: rows.find(r => r.name === "http-500")?.zeroResponseCount === 0,
  webkitNotRunLocally: true,
  webkitShapePinnedInTest: "W33 replays the exact recorded CI payload shape: all sizes zero => UNMEASURED, no holder",
};
writeFileSync(join(out, "calibrated-signal.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ chromiumCalibrates: report.chromiumCalibrates, healthyNamesNothing: report.healthyNamesNothing,
  cancelledStillObserved: report.cancelledStillObserved,
  cancelledNotClaimedAsHolderWhenLoadFired: report.cancelledNotClaimedAsHolderWhenLoadFired,
  stalledNamedAsHolder: report.stalledNamedAsHolder, empty200NotNamed: report.empty200NotNamed,
  http500NotNamedBySizeSignal: report.http500NotNamedBySizeSignal }, null, 2));
await browser.close();
