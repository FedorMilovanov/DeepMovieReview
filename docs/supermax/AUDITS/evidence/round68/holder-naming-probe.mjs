/**
 * R68 / W27 — «declared == recorded, loadFired: false» больше не означает
 * «подозреваемых нет». Зонд воспроизводит форму отказа CI на живом Chromium.
 *
 * Продукт не меняется. Отказ создаётся маршрутом Playwright, а не правкой кода.
 * WebKit в песочнице нет, поэтому строка отказа здесь chromium-овая; форма
 * счётчиков та же, что CI записал для webkit на 5ddfbe2.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { gotoWithLoadDiagnostics } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R68_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r68-holder-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];

/** Parses the diagnostic payload back out of the thrown message. */
function payloadOf(message) {
  const at = message.indexOf("Navigation diagnostics");
  if (at < 0) return null;
  const start = message.indexOf("{", at);
  const end = message.lastIndexOf("}");
  try { return JSON.parse(message.slice(start, end + 1)); } catch { return null; }
}

async function scenario(name, setup, timeout) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const sheet = await page.request.get(`${base}${route}`);
  const html = await sheet.text();
  const href = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/.exec(html)?.[1] ?? null;
  if (setup) await setup(page, href);
  let thrown = null;
  try { await gotoWithLoadDiagnostics(page, `${base}${route}`, { waitUntil: "load", timeout }); }
  catch (error) { thrown = error; }
  const payload = thrown ? payloadOf(thrown.message) : null;
  // На здоровой странице зонд не читается вовсе — это контракт success-path.
  // Отсутствие диагностики записывается как факт, а не как ноль держателей.
  const row = {
    name, stylesheet: href ? href.split("/").pop() : null,
    timedOut: Boolean(thrown), diagnosticRead: Boolean(payload),
    loadFired: payload?.loadFired ?? null,
    declared: payload?.declared ?? null, recorded: payload?.recorded ?? null,
    countSuspected: payload?.countSuspected ?? null,
    suspected: payload?.suspected ?? null,
    holders: payload?.holders ?? null,
    countersBalanced: payload ? JSON.stringify(payload.declared) === JSON.stringify(payload.recorded) : null,
  };
  rows.push(row);
  console.log(`${name}: timedOut=${row.timedOut} diagnostic=${row.diagnosticRead} loadFired=${row.loadFired} balanced=${row.countersBalanced} countSuspected=${JSON.stringify(row.countSuspected)} suspected=${JSON.stringify(row.suspected)} holders=${row.holders ? row.holders.length : "n/a"}`);
  await page.close();
}

// Здоровая страница: никаких держателей, load наступает.
await scenario("healthy", null, 30000);
// Отменённый лист стилей — форма CI: запрос записан, но load не наступает.
await scenario("stylesheet-cancelled", async (page, href) => {
  if (href) await page.route(new URL(href, base).href, r => r.abort("failed"));
}, 8000);
// Лист стилей завис навсегда: держатель виден и по счётчикам, и по pending.
await scenario("stylesheet-stalled", async (page, href) => {
  if (href) await page.route(new URL(href, base).href, () => {});
}, 8000);

const cancelled = rows.find(r => r.name === "stylesheet-cancelled");
const stalled = rows.find(r => r.name === "stylesheet-stalled");
const healthy = rows.find(r => r.name === "healthy");
// Отмена листа стилей в Chromium НЕ блокирует load — измеренное отличие движков.
// Форму CI (счётчики равны, load не наступил) здесь воспроизвести нельзя;
// она проверена на точном записанном полезном грузе CI в юнит-тесте W27.
const ciPayload = {
  network: { pending: [], failed: [{ type: "stylesheet", url: "3sc2qf8kb0emd.css", error: "Load request cancelled" }], nonOk: [] },
  declared: { scripts: 13, styles: 3, images: 0 }, recorded: { scripts: 13, styles: 3, images: 0 },
  suspected: [], loadFired: false,
};
const { nameLoadHolders } = await import("../../../../../scripts/lib/load-diagnostics.mjs");
const named = nameLoadHolders(ciPayload);
const report = {
  baseUrl: base, route, outDir: out, browser: browser.version(), rows,
  healthyReadsNoDiagnostic: healthy ? healthy.timedOut === false && healthy.diagnosticRead === false : null,
  stalledNamesStyles: stalled ? stalled.suspected.includes("styles") && stalled.holders.length === 1 : null,
  chromiumFiresLoadOnCancelledStylesheet: cancelled ? cancelled.timedOut === false : null,
  ciPayloadReplay: { countSuspected: named.countSuspected, suspected: named.suspected, holders: named.holders },
  ciPayloadNamesStyles: named.countSuspected.length === 0 && named.suspected.includes("styles") &&
    named.holders[0].url === "3sc2qf8kb0emd.css",
  webkitNotRunLocally: true,
};
writeFileSync(join(out, "holder-naming.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ healthyReadsNoDiagnostic: report.healthyReadsNoDiagnostic, stalledNamesStyles: report.stalledNamesStyles,
  chromiumFiresLoadOnCancelledStylesheet: report.chromiumFiresLoadOnCancelledStylesheet,
  ciPayloadNamesStyles: report.ciPayloadNamesStyles }, null, 2));
await browser.close();
