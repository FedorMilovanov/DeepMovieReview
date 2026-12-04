/**
 * R78 / W50 — наблюдается само событие load, а не вывод из популяций.
 *
 * Все перечислимые популяции на хосте исчерпаны (pendingAllCount 0 по всем
 * типам, кадров и медиа нет, шрифты загружены, обход shadow дошёл до конца),
 * а load не наступает. Значит прибор обязан сказать прямо: было событие или
 * нет, сколько живёт документ, сколько было навигаций, какие фреймы видит
 * транспорт.
 *
 * Контроль идёт ЧЕРЕЗ поставленный gotoWithLoadDiagnostics, а не через его
 * копию: иначе проверялась бы копия (правило R73).
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { gotoWithLoadDiagnostics } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R78_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r78-load-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];
const stall = () => new Promise(resolve => setTimeout(resolve, 30000));

const payloadOf = error => {
  const marker = "Navigation diagnostics (awaited load): ";
  const at = error.message.indexOf(marker);
  if (at < 0) return null;
  const body = error.message.slice(at + marker.length);
  try { return JSON.parse(body.slice(0, body.lastIndexOf("}") + 1)); } catch { /* обрезано пределом */ }
  // Сообщение обрезается LOAD_DIAGNOSTIC_LIMIT. Восстанавливается только
  // видимый префикс — до последнего целого поля верхнего уровня; дальше
  // ничего не додумывается.
  // Предел сообщения — 1200 символов, и срез может попасть куда угодно.
  // Восстановление идёт по последнему ЦЕЛОМУ полю верхнего уровня: скобки и
  // строки учитываются, дальше среза ничего не додумывается.
  let depth = 0, inString = false, escaped = false;
  const cuts = [];
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inString) { if (escaped) escaped = false; else if (ch === "\\") escaped = true; else if (ch === '"') inString = false; continue; }
    if (ch === '"') { inString = true; continue; }
    if (ch === "{" || ch === "[") depth += 1;
    else if (ch === "}" || ch === "]") depth -= 1;
    else if (ch === "," && depth === 1) cuts.push(i);
  }
  for (let i = cuts.length - 1; i >= 0; i--) {
    try { return JSON.parse(body.slice(0, cuts[i]) + "}"); } catch { /* пробуем более ранний срез */ }
  }
  return { truncated: true, head: body.slice(0, 300) };
};

async function scenario(name, { pattern, inject, waitUntil = "load", timeout = 6000 } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const intercepted = [];
  if (pattern) await page.route(pattern, r => { intercepted.push(r.request().url()); return stall(); });
  if (inject) await page.addInitScript(inject);
  let threw = false, payload = null, direct = null;
  try { await gotoWithLoadDiagnostics(page, `${base}${route}`, { waitUntil, timeout }); }
  catch (error) { threw = true; payload = payloadOf(error); }
  // Прямое чтение меток после возврата — то же окно, тот же регистратор.
  direct = await page.evaluate(() => ({
    marks: Array.isArray(window.__dmrLoadEvents) ? window.__dmrLoadEvents : null,
    readyState: document.readyState,
    age: Math.round(performance.now()),
  }));
  const row = {
    name, threw, intercepted: intercepted.length,
    marks: direct.marks, readyState: direct.readyState, documentAge: direct.age,
    loadFired: payload?.loadFired ?? null,
    payloadLoadEvents: payload?.loadEvents ?? null,
    payloadDocumentAge: payload?.documentAge ?? null,
    prerendering: payload?.prerendering ?? null,
    navigations: payload?.network?.navigations ?? null,
    frames: payload?.frames ?? null,
    pendingAllCount: payload?.network?.pendingAllCount ?? null,
  };
  rows.push(row);
  const types = (direct.marks ?? []).map(m => m.type).join(",");
  console.log(`${name}: threw=${threw} marks=[${types}] readyState=${direct.readyState} nav=${row.navigations} frames=${Array.isArray(row.frames) ? row.frames.length : JSON.stringify(row.frames)}`);
  await page.close();
}

await scenario("healthy");
await scenario("image-stalled", {
  pattern: "**/r78-stalled.png",
  inject: `(() => { const add = () => { const i = new Image(); i.src = "/r78-stalled.png"; window.__keep = i; }; if (document.body) add(); else document.addEventListener("DOMContentLoaded", add); })()`,
});
// Диагностика публикуется только на отказе, поэтому обе сцены ниже держат
// load зависшей картинкой — иначе контролёр проверял бы успешный путь, где
// полезных полей нет вовсе. Прошлый вариант проходил по слабой запасной
// проверке «goto не упал», что ничего не доказывало.
const stallImage = `(() => { const add = () => { const i = new Image(); i.src = "/r78-stalled.png"; window.__keep = i; }; if (document.body) add(); else document.addEventListener("DOMContentLoaded", add); })()`;
await scenario("second-navigation", {
  pattern: "**/r78-stalled.png",
  inject: `(() => {
    ${stallImage}
    document.addEventListener("DOMContentLoaded", () => {
      if (!location.href.includes("r78=second")) setTimeout(() => location.replace(location.href + "&r78=second"), 200);
    });
  })()`,
  timeout: 6000,
});
// Отсоединённый фрейм: транспорт видит то, чего в DOM уже нет.
await scenario("detached-frame", {
  pattern: "**/r78-stalled.png",
  inject: `(() => {
    ${stallImage}
    const add = () => { const f = document.createElement("iframe"); f.src = "about:blank"; document.body.appendChild(f); setTimeout(() => f.remove(), 300); };
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
  })()`,
  timeout: 6000,
});

await browser.close();
const get = name => rows.find(r => r.name === name);
const healthy = get("healthy"), stalled = get("image-stalled");
const hasMark = (row, type) => (row?.marks ?? []).some(m => m.type === type);
const report = {
  base, route, engine: "chromium", webkit: "NOT RUN locally",
  rows,
  checks: {
    recorderInstalledOnEveryScenario: rows.every(r => Array.isArray(r.marks)),
    healthyRecordsLoad: hasMark(healthy, "load"),
    healthyRecordsInteractive: (healthy?.marks ?? []).some(m => m.type === "readystatechange" && m.state === "interactive"),
    stalledScenarioRan: (stalled?.intercepted ?? 0) > 0,
    stalledRecordsNoLoad: stalled?.intercepted ? !hasMark(stalled, "load") : null,
    stalledStillRecordsInteractive: stalled?.intercepted ? (stalled?.marks ?? []).some(m => m.type === "readystatechange" && m.state === "interactive") : null,
    stalledDocumentAgeMeasured: stalled?.intercepted ? stalled.documentAge > 0 : null,
    payloadCarriesMarks: stalled?.intercepted ? Array.isArray(stalled.payloadLoadEvents) : null,
    payloadCarriesNavigations: stalled?.intercepted ? Number.isInteger(stalled.navigations) : null,
    payloadCarriesFrames: stalled?.intercepted ? Array.isArray(stalled.frames) : null,
    secondNavigationRan: get("second-navigation")?.threw === true && (get("second-navigation")?.intercepted ?? 0) > 0,
    // Маршрут /article?spoilers=major ОТВЕЧАЕТ ПЕРЕАДРЕСАЦИЕЙ, поэтому две
    // навигации — это фон, а не доказательство. Требуется строго больше фона.
    baselineNavigations: stalled?.navigations ?? null,
    secondNavigationCounted: get("second-navigation")?.threw && stalled?.navigations != null
      ? (get("second-navigation")?.navigations ?? 0) > stalled.navigations : null,
    detachedFrameRan: get("detached-frame")?.threw === true && (get("detached-frame")?.intercepted ?? 0) > 0,
    frameTreePublished: get("detached-frame")?.threw ? Array.isArray(get("detached-frame")?.frames) : null,
    // Замерено: удалённый из DOM фрейм в дереве Playwright НЕ появляется.
    // Значит дерево фреймов не подтверждает гипотезу «осиротевший фрейм».
    detachedFrameVisibleInTree: get("detached-frame")?.threw && Array.isArray(get("detached-frame")?.frames) && Array.isArray(stalled?.frames)
      ? get("detached-frame").frames.length > stalled.frames.length : null,
  },
  note: "A missing recorder would publish loadEvents null (UNMEASURED), never an empty array that looks like 'no events'.",
};
writeFileSync(join(out, "load-events.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report.checks, null, 2));
