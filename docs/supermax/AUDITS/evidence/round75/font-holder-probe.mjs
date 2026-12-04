/**
 * R75 / W41 — шрифт как держатель load: положительный контроль на живом Chromium.
 *
 * W40 назвал неприписанную популяцию зонда, и это оказались предзагруженные
 * вебшрифты (чек 144343609168 на 725691f). Шрифты — единственная блокирующая
 * load популяция, которую `declared` никогда не считал: там только скрипты,
 * листы и картинки. Resource Timing не перечисляет незавершённые запросы
 * (R53 / D65), поэтому `declared == recorded` может держаться, пока шрифт
 * ещё грузится и держит load.
 *
 * Здесь это проверяется НЕ рассуждением: лист и шрифт задерживаются по
 * отдельности, и сравнивается, что зонд называет в каждом случае.
 *
 * Продукт не меняется. WebKit локально NOT RUN.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { LOAD_PROBE_EXPRESSION } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R75_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r75-font-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];

async function scenario(name, setup, timeout = 6000) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const response = await page.request.get(`${base}${route}`);
  const html = await response.text();
  const sheet = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/.exec(html)?.[1] ?? null;
  // Шрифты объявлены в CSS через @font-face, а не HTML-предзагрузкой: поиск
  // по HTML давал null, и сценарии со шрифтом были пустыми. Перехват ведётся
  // по образцу адреса, а первый реально перехваченный адрес записывается.
  const intercepted = [];
  if (setup) await setup(page, { sheet: sheet && new URL(sheet, base).href, intercepted });
  let threw = false;
  try { await page.goto(`${base}${route}`, { waitUntil: "load", timeout }); } catch { threw = true; }
  await page.waitForTimeout(200);
  const probe = await page.evaluate(LOAD_PROBE_EXPRESSION);
  // Адрес читается ПОСЛЕ навигации: до неё перехват ещё пуст.
  const font = intercepted[0] ?? null;
  const row = {
    name, gotoThrew: threw,
    fontTarget: font ? font.split("/").pop() : null,
    fontsIntercepted: intercepted.length,
    loadFired: probe.loadFired, readyState: probe.readyState,
    suspected: probe.suspected, countSuspected: probe.countSuspected,
    fontHolders: probe.fontHolders,
    fontFaces: probe.fontFaces ? { total: probe.fontFaces.total, byStatus: probe.fontFaces.byStatus, setStatus: probe.fontFaces.setStatus, pending: probe.fontFaces.pending } : null,
    declared: probe.declared, recorded: probe.recorded,
    unattributedCount: probe.unattributedCount,
  };
  rows.push(row);
  console.log(`${name}: threw=${threw} loadFired=${row.loadFired} suspected=${JSON.stringify(row.suspected)} fonts=${JSON.stringify(row.fontFaces?.byStatus)} pending=${JSON.stringify(row.fontFaces?.pending)}`);
  await page.close();
}

const stall = () => async () => { await new Promise(resolve => setTimeout(resolve, 30000)); };

await scenario("healthy", null);
await scenario("font-stalled", async (page, { intercepted }) => {
  await page.route("**/*.woff2", async route => { intercepted.push(route.request().url()); await stall()(); });
});
await scenario("sheet-stalled", async (page, { sheet }) => { if (sheet) await page.route(sheet, stall()); });
await scenario("font-aborted", async (page, { intercepted }) => {
  await page.route("**/*.woff2", route => { intercepted.push(route.request().url()); return route.abort("failed"); });
});

await browser.close();

const healthy = rows.find(r => r.name === "healthy");
const fontStalled = rows.find(r => r.name === "font-stalled");
const sheetStalled = rows.find(r => r.name === "sheet-stalled");
const fontAborted = rows.find(r => r.name === "font-aborted");
const report = {
  base, route, engine: "chromium", webkit: "NOT RUN locally",
  rows,
  fontsObservedOnHealthyPage: healthy?.fontFaces ? healthy.fontFaces.total > 0 : null,
  healthyNamesNothing: healthy ? healthy.suspected.length === 0 : null,
  // Положительный контроль: зависший шрифт держит load и назван.
  // Пустой перехват = сценарий не состоялся, это UNMEASURED, а не «шрифт не
  // держит load». Первый прогон именно так и промахнулся: шрифты идут из CSS.
  fontScenarioActuallyRan: fontStalled ? fontStalled.fontsIntercepted > 0 : null,
  stalledFontHoldsLoad: fontStalled?.fontsIntercepted ? fontStalled.loadFired === false : null,
  stalledFontNamedAsHolder: fontStalled?.fontsIntercepted ? fontStalled.suspected.includes("fonts") : null,
  // Тот же случай раньше был невидим: счётчик уравновешен.
  stalledFontInvisibleToCountHint: fontStalled?.fontsIntercepted ? fontStalled.countSuspected.length === 0 : null,
  stalledFontDeclaredEqualsRecorded: fontStalled?.fontsIntercepted
    ? JSON.stringify(fontStalled.declared) === JSON.stringify(fontStalled.recorded) : null,
  sheetStalledStillNamedByCount: sheetStalled ? sheetStalled.suspected.includes("styles") : null,
  abortedFontNotClaimedAsHolder: fontAborted?.fontsIntercepted ? !fontAborted.suspected.includes("fonts") : null,
};
writeFileSync(join(out, "font-holder.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({
  fontsObservedOnHealthyPage: report.fontsObservedOnHealthyPage,
  fontScenarioActuallyRan: report.fontScenarioActuallyRan,
  healthyNamesNothing: report.healthyNamesNothing,
  stalledFontHoldsLoad: report.stalledFontHoldsLoad,
  stalledFontNamedAsHolder: report.stalledFontNamedAsHolder,
  stalledFontInvisibleToCountHint: report.stalledFontInvisibleToCountHint,
  stalledFontDeclaredEqualsRecorded: report.stalledFontDeclaredEqualsRecorded,
  sheetStalledStillNamedByCount: report.sheetStalledStillNamedByCount,
  abortedFontNotClaimedAsHolder: report.abortedFontNotClaimedAsHolder,
}, null, 2));
