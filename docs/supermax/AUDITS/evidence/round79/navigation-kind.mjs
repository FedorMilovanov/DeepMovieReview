// R79. Что именно является второй навигацией? Простой goto даёт 1, путь отказа
// даёт 2. Проверяется версия «это однодокументная навигация после гидратации»,
// а не переадресация: меток installed должно остаться ровно одна.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
import { gotoWithLoadDiagnostics } from "../../../../../scripts/lib/load-diagnostics.mjs";
const browser = await chromium.launch({ executablePath: "/tmp/chromium" });
const page = await browser.newPage();
const events = [];
const started = Date.now();
page.on("framenavigated", f => events.push({ ms: Date.now() - started, main: f === page.mainFrame(), url: f.url() }));
await page.route("**/r79-stalled.png", () => new Promise(r => setTimeout(r, 30000)));
await page.addInitScript(`(() => { const add = () => { const i = new Image(); i.src = "/r79-stalled.png"; window.__k = i; }; if (document.body) add(); else document.addEventListener("DOMContentLoaded", add); })()`);
let payload = null;
try { await gotoWithLoadDiagnostics(page, "http://127.0.0.1:3920/films/the-truman-show/article?spoilers=major", { waitUntil: "load", timeout: 6000 }); }
catch (e) {
  const at = e.message.indexOf("Navigation diagnostics (awaited load): ");
  const body = e.message.slice(at + 39);
  const cut = body.indexOf(',"zeroResponse":[');
  try { payload = JSON.parse(body.slice(0, cut > 0 ? cut : body.lastIndexOf("}")) + (cut > 0 ? "}" : "")); } catch { payload = { head: body.slice(0, 200) }; }
}
const marks = await page.evaluate(() => window.__dmrLoadEvents);
const installed = marks.filter(m => m.type === "installed").length;
const report = {
  events, installedMarks: installed, marks,
  // Считается по прямым наблюдениям (события транспорта и метки документа),
  // а не по разобранному сообщению: оно обрезается пределом в 1200 символов.
  observedNavigations: events.length,
  reportedNavigations: payload?.network?.navigations ?? null,
  documentStarts: installed,
  sameDocumentNavigations: events.length - installed,
  sameUrl: new Set(events.map(e => e.url)).size === 1,
  verdict: installed === 1 && events.length > 1 && new Set(events.map(e => e.url)).size === 1
    ? "SECOND_NAVIGATION_IS_SAME_DOCUMENT" : "UNMEASURED",
};
writeFileSync("docs/supermax/AUDITS/evidence/round79/navigation-kind.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ events: events.map(e => ({ ms: e.ms, url: e.url.slice(-44) })), installed, reportedNavigations: report.reportedNavigations, verdict: report.verdict }, null, 2));
await browser.close();
