/**
 * R69 / W30 — сканер скриптов не знает про комментарии и кавычки атрибутов.
 *
 * MAX (7365564576, подтверждено 7365698166) указал: `html-scan.mjs` ищет
 * `<script` в сыром исходнике, не пропуская HTML-комментарии и не отслеживая
 * кавычки атрибутов. Зонд строит отрицательные фикстуры и сверяет их с
 * НАСТОЯЩИМ парсером браузера, а не с моим представлением о HTML.
 *
 * Продукт не меняется. Эталон — document.scripts и textContent живого Chromium.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { extractScripts, stripScripts } from "../../../../../scripts/lib/html-scan.mjs";

const out = process.env.R69_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r69-scan-"));
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");

// Каждая фикстура содержит ровно один НАСТОЯЩИЙ скрипт с телом PAYLOAD,
// кроме помеченных «no real script». Ложный токен стоит раньше настоящего.
const fixtures = [
  { name: "контроль: обычный скрипт", html: "<p>VISIBLE</p><script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный открывающий токен в комментарии", html: "<!-- <script> -->VISIBLE<p>keep</p><script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный токен в двойных кавычках атрибута", html: '<div title="<script>">VISIBLE</div><script>PAYLOAD</script>', realScripts: 1 },
  { name: "ложный токен в одинарных кавычках атрибута", html: "<div title='<script'>VISIBLE</div><script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный токен в кавычках с '>' внутри", html: '<div title="<script x=>">VISIBLE</div><script>PAYLOAD</script>', realScripts: 1 },
  { name: "целиком скрипт внутри комментария", html: "<!-- <script>GHOST</script> -->VISIBLE<script>PAYLOAD</script>", realScripts: 1 },
  { name: "комментарий без настоящего скрипта", html: "<!-- <script>GHOST</script> -->VISIBLE", realScripts: 0 },
  { name: "ложный токен в незакрытом комментарии", html: "<!-- <script> -->VISIBLE", realScripts: 0 },
  { name: "'>' внутри комментария ДО ложного токена", html: "<!-- > <script> -->VISIBLE<p>keep</p><script>PAYLOAD</script>", realScripts: 1 },
  { name: "текст с '>' в комментарии перед ложным токеном", html: "<!-- a > b <script> -->VISIBLE<script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный токен в теле style", html: "<style>/* <script> */ p{color:red}</style>VISIBLE<script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный токен в textarea (RCDATA)", html: "<textarea><script></textarea>VISIBLE<script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный токен в title (RCDATA)", html: "<title><script></title>VISIBLE<script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный токен в атрибуте без кавычек", html: "<div data-x=<script>>VISIBLE</div><script>PAYLOAD</script>", realScripts: 1 },
  { name: "два настоящих скрипта и комментарий между", html: "VISIBLE<script>A</script><!-- <script> --><script>B</script>", realScripts: 2 },
  { name: "видимый текст угловыми скобками не тег", html: "<p>VISIBLE a < b and c > d</p><script>PAYLOAD</script>", realScripts: 1 },
  { name: "ложный токен в noscript (зависит от scripting)", html: "<noscript><script>GHOST</script></noscript>VISIBLE<script>PAYLOAD</script>", realScripts: null },
];

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const page = await browser.newPage();
const rows = [];
for (const fixture of fixtures) {
  // Эталон: настоящий парсер. setContent даёт документ без внешних загрузок.
  await page.setContent(`<!doctype html><html><head></head><body>${fixture.html}</body></html>`, { waitUntil: "domcontentloaded" });
  const truth = await page.evaluate(() => ({
    scripts: [...document.scripts].map(s => s.textContent),
    bodyText: document.body.textContent,
    scriptCount: document.scripts.length,
  }));
  const extracted = extractScripts(fixture.html);
  const stripped = stripScripts(fixture.html);
  // Видимый текст, который сканер обязан сохранить: он есть в document.body
  // и не входит ни в один настоящий скрипт.
  const visibleKept = stripped.includes("VISIBLE");
  const row = {
    name: fixture.name, html: fixture.html,
    browserScriptCount: truth.scriptCount, browserScripts: truth.scripts,
    scannerScriptCount: extracted.length, scannerScripts: extracted,
    stripped, visibleTextPreserved: visibleKept,
    countAgreesWithBrowser: extracted.length === truth.scriptCount,
    // Главный признак: сканер удалил текст, который браузер показывает.
    deletesVisibleText: truth.bodyText.includes("VISIBLE") && !visibleKept,
  };
  rows.push(row);
  console.log(`${row.deletesVisibleText ? "DELETES TEXT" : row.countAgreesWithBrowser ? "ok          " : "COUNT DIFF  "} browser=${truth.scriptCount} scanner=${extracted.length} visible=${visibleKept} :: ${fixture.name}`);
}

// Живые маршруты продукта: числа не должны меняться от правки сканера.
const routes = ["/", "/films", "/films/the-truman-show", "/films/the-truman-show/article?spoilers=full", "/films/the-truman-show/making", "/methodology"];
const live = [];
for (const route of routes) {
  const response = await fetch(`${base}${route}`);
  const html = await response.text();
  const scripts = extractScripts(html);
  const flight = scripts.filter(s => s.includes("self.__next_f.push")).join("");
  live.push({ route, status: response.status, bytes: html.length, scripts: scripts.length,
    flightUtf16: flight.length, markupUtf16: stripScripts(html).length,
    hasCommentedScriptToken: /<!--[^]*?<script/i.test(html) });
}
for (const l of live) console.log(`live ${l.route}: scripts=${l.scripts} flight=${l.flightUtf16} markup=${l.markupUtf16}`);

// noscript намеренно не считается raw-text: модель содержимого зависит от
// scripting. Проверяем ОБА состояния настоящим браузером, а не выбираем одно.
const noscript = fixtures.find(f => f.name.includes("noscript"));
const scriptingStates = [];
for (const javaScriptEnabled of [true, false]) {
  const context = await browser.newContext({ javaScriptEnabled });
  const probePage = await context.newPage();
  await probePage.setContent(`<!doctype html><html><head></head><body>${noscript.html}</body></html>`, { waitUntil: "domcontentloaded" });
  const count = await probePage.evaluate(() => document.scripts.length);
  scriptingStates.push({ javaScriptEnabled, browserScriptCount: count,
    scannerScriptCount: extractScripts(noscript.html).length });
  await context.close();
}
const scannerCount = extractScripts(noscript.html).length;

const report = {
  baseUrl: base, outDir: out, browser: browser.version(), rows, live,
  noscriptScriptingStates: scriptingStates,
  noscriptScannerAgreesWithNoJs: scriptingStates.find(s => !s.javaScriptEnabled)?.browserScriptCount === scannerCount,
  noscriptBoundary: "noscript не считается raw-text: при выключенном scripting его содержимое — разметка, и аудиты идут обоими путями",
  deletesVisibleTextCount: rows.filter(r => r.deletesVisibleText).length,
  countDisagreements: rows.filter(r => !r.countAgreesWithBrowser).map(r => r.name),
  groundTruth: "document.scripts / document.body.textContent живого Chromium, не моё представление о HTML",
};
writeFileSync(join(out, "script-context-fixtures.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ deletesVisibleTextCount: report.deletesVisibleTextCount,
  countDisagreements: report.countDisagreements }, null, 2));
await browser.close();
