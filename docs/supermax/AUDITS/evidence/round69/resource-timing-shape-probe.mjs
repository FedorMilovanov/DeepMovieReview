/**
 * R69 / W32 — можно ли назвать держателя БЕЗ сетевого лога.
 *
 * Правка W27 живёт в обёртке Playwright. Транспорт Apple Events
 * (`safari-desktop.mjs`, задание Actual AT) сетевого лога не имеет, и на
 * 18053f6 он снова записал `suspected: []` при `loadFired: false`.
 * Зонд измеряет, что Resource Timing знает об отменённом запросе, чтобы
 * понять: доступен ли признак внутри страницы, а не только снаружи.
 *
 * Продукт не меняется. Отказ создаётся маршрутом Playwright.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R69_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r69-timing-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });

const READ = `(() => {
  const entries = performance.getEntriesByType('resource')
    .filter(e => e.name.endsWith('.css'))
    .map(e => ({ name: e.name.split('/').pop(), initiatorType: e.initiatorType,
      startTime: Math.round(e.startTime), responseEnd: Math.round(e.responseEnd),
      duration: Math.round(e.duration), transferSize: e.transferSize,
      encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize,
      nextHopProtocol: e.nextHopProtocol, responseStatus: e.responseStatus ?? null }));
  const nav = performance.getEntriesByType('navigation')[0] || null;
  return { entries, loadFired: nav ? nav.loadEventStart > 0 : null, readyState: document.readyState };
})()`;

async function scenario(name, setup, waitMs) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const response = await page.request.get(`${base}${route}`);
  const html = await response.text();
  const href = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/.exec(html)?.[1] ?? null;
  const target = href ? new URL(href, base).href : null;
  if (setup && target) await setup(page, target);
  try { await page.goto(`${base}${route}`, { waitUntil: "load", timeout: waitMs }); } catch { /* отказ ожидаем */ }
  await page.waitForTimeout(300);
  const read = await page.evaluate(READ);
  const row = { name, stylesheet: href ? href.split("/").pop() : null, ...read };
  console.log(`${name}: loadFired=${read.loadFired} readyState=${read.readyState}`);
  for (const e of read.entries) {
    console.log(`   ${e.name} responseEnd=${e.responseEnd} duration=${e.duration} transfer=${e.transferSize} encoded=${e.encodedBodySize} decoded=${e.decodedBodySize} status=${e.responseStatus}`);
  }
  await page.close();
  return row;
}

const rows = [];
rows.push(await scenario("healthy", null, 30000));
rows.push(await scenario("cancelled", (page, target) => page.route(target, r => r.abort("failed")), 8000));
rows.push(await scenario("http-500", (page, target) => page.route(target, r => r.fulfill({ status: 500, body: "" })), 8000));
rows.push(await scenario("empty-200", (page, target) => page.route(target, r => r.fulfill({ status: 200, contentType: "text/css", body: "" })), 8000));
// Второй заход по тому же адресу: проверка, что кэш не выглядит как отказ.
const warm = await browser.newPage();
await warm.goto(`${base}${route}`, { waitUntil: "load", timeout: 30000 });
await warm.close();
rows.push(await scenario("cached-second-visit", null, 30000));

/** Признак-кандидат: ответ не принят вовсе, при этом запрос завершён. */
const candidate = e => e.responseEnd > 0 && e.encodedBodySize === 0 && e.decodedBodySize === 0 && e.transferSize === 0;
const classification = rows.map(row => ({
  name: row.name, loadFired: row.loadFired,
  flagged: row.entries.filter(candidate).map(e => e.name),
  entryCount: row.entries.length,
}));
const report = {
  baseUrl: base, route, outDir: out, browser: browser.version(), rows, classification,
  candidateRule: "responseEnd > 0 && encodedBodySize === 0 && decodedBodySize === 0 && transferSize === 0",
  cancelledFlagged: classification.find(c => c.name === "cancelled")?.flagged ?? [],
  healthyFlagged: classification.find(c => c.name === "healthy")?.flagged ?? [],
  empty200Flagged: classification.find(c => c.name === "empty-200")?.flagged ?? [],
  cachedFlagged: classification.find(c => c.name === "cached-second-visit")?.flagged ?? [],
  webkitNotRunLocally: true,
  appleEventsTransportNotRunLocally: true,
};
writeFileSync(join(out, "resource-timing-shape.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ cancelledFlagged: report.cancelledFlagged, healthyFlagged: report.healthyFlagged,
  empty200Flagged: report.empty200Flagged, cachedFlagged: report.cachedFlagged }, null, 2));
await browser.close();
