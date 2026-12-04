/**
 * R68 / W29 — граничные контроли предиката `expectedPageErrors` из e240f95.
 *
 * SEXTANT (7365240737) и MAX §17 LIII (7365235979) независимо указали, что
 * условие шире своей цели: `includes(host)` вместо сравнения origin, и нет
 * требования, чтобы запрос был prefetch. Оба просили отрицательные контроли.
 * Этот зонд их строит: предикат читается с ТОЧНОЙ головы e240f95, не с памяти.
 *
 * Продукт и проверка не меняются. Живой WebKit не запускался — это проверка
 * классификатора по строкам, а не воспроизведение сломанной навигации.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const revision = process.env.R68_PR160_REF ?? "pr160-r68";
const source = execFileSync("git", ["show", `${revision}:scripts/reading-quality-audit.mjs`], { encoding: "utf8" });
const head = execFileSync("git", ["rev-parse", revision], { encoding: "utf8" }).trim();
const out = process.env.R68_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r68-predicate-"));

// Извлекаем сам предикат из исходника головы, чтобы не переписывать его вручную.
const start = source.indexOf('if (/due to access control checks/i.test(message)');
const end = source.indexOf("report.expectedPageErrors.push", start);
if (start < 0 || end < 0) throw new Error("predicate not found at the named revision");
const condition = source.slice(start + 3, source.indexOf(") {", start) + 1);
const base = "http://127.0.0.1:3212";
// Предикат головы исполняется как есть, без переписывания от руки.
const classify = new Function("message", "base", `return (${condition});`);

// ТОЧНАЯ строка из reading-webkit/results.json на ff69694 (job 143933506203).
// WebKit пишет «http: /» — с пробелом после двоеточия. Синтетическая
// строка с обычным «http://» здесь была бы подменой улики.
const observed = "Fetch API cannot load http: /127.0.0.1:3212/methodology?_rsc=LVGQgsQG-zdr86pA due to access control checks.";
const cases = [
  { name: "наблюдавшаяся строка CI (положительный контроль)", message: observed, intended: true },
  { name: "тот же origin, другой путь (форма WebKit)", message: "Fetch API cannot load http: /127.0.0.1:3212/films?_rsc=k due to access control checks.", intended: true },
  { name: "ЧУЖОЙ origin, наш хост в query", message: "Fetch API cannot load https: /evil.test/steal?next=127.0.0.1:3212&_rsc=k due to access control checks.", intended: false },
  { name: "ЧУЖОЙ origin, наш хост в userinfo", message: "Fetch API cannot load https: /127.0.0.1:3212@evil.test/x?_rsc=k due to access control checks.", intended: false },
  { name: "ЧУЖОЙ origin, наш хост в пути", message: "Fetch API cannot load https: /evil.test/127.0.0.1:3212/x?_rsc=k due to access control checks.", intended: false },
  { name: "наш origin, но НЕ RSC-навигация (обычный fetch)", message: "Fetch API cannot load http: /127.0.0.1:3212/api/private?_rsc=k due to access control checks.", intended: false },
  { name: "другой движок, та же строка", message: observed, intended: true, note: "предикат не различает движок" },
  { name: "RSC без ключа", message: "Fetch API cannot load http: /127.0.0.1:3212/methodology due to access control checks.", intended: false },
  { name: "другая формулировка ошибки", message: "TypeError: Load failed http: /127.0.0.1:3212/methodology?_rsc=k", intended: false },
  { name: "обычный http:// (chromium-форма той же ошибки)", message: "Fetch API cannot load http://127.0.0.1:3212/methodology?_rsc=k due to access control checks", intended: true },
  { name: "регистр формулировки", message: observed.replace("due to access control checks", "DUE TO ACCESS CONTROL CHECKS"), intended: true },
];

const rows = cases.map(({ name, message, intended, note }) => {
  const excused = classify(message, base);
  return { name, message, intended, excused, matchesIntent: excused === intended, note: note ?? null };
});
const tooWide = rows.filter(r => r.excused && !r.intended);
const tooNarrow = rows.filter(r => !r.excused && r.intended);

// Сужение, предложенное MAX (§17 LIII) и повторённое мной в первой версии
// этого зонда: строгий `https?://` + сравнение host. На ТОЧНОЙ строке WebKit
// оно не находит URL вовсе — и перестаёт извинять наблюдавшийся случай.
const strictOriginOf = message => {
  const url = /https?:\/\/[^\s"']+/.exec(message)?.[0];
  try { return url ? new URL(url).host : null; } catch { return null; }
};
const maxNarrowing = rows.map(row => ({
  name: row.name, intended: row.intended,
  excused: classify(row.message, base) && strictOriginOf(row.message) === new URL(base).host,
}));
// Сужение, которое переживает форму WebKit: пробел после двоеточия снимается
// только между схемой и «/», затем URL разбирается целиком.
const tolerantOriginOf = message => {
  // Измерено: WebKit печатает «http: /host» — пробел после двоеточия и ОДИН слэш.
  // Поле `page` того же события содержит нормальный «http://host», поэтому
  // расхождение относится к тексту сообщения, а не к адресу страницы.
  const raw = /https?:\s*\/{1,2}[^\s"']+/.exec(message)?.[0];
  if (!raw) return null;
  try { return new URL(raw.replace(/^(https?:)\s*\/{1,2}/, "$1//")).host; } catch { return null; }
};
const narrowed = rows.map(row => ({
  name: row.name, intended: row.intended,
  excused: classify(row.message, base) && tolerantOriginOf(row.message) === new URL(base).host,
}));
const report = {
  revision: head, ref: revision, base, condition, outDir: out,
  rows, tooWideCount: tooWide.length, tooNarrowCount: tooNarrow.length,
  tooWide: tooWide.map(r => r.name), tooNarrow: tooNarrow.map(r => r.name),
  maxNarrowing: { rows: maxNarrowing,
    breaksObservedCase: !maxNarrowing.find(r => r.name.startsWith("наблюдавшаяся"))?.excused,
    falseNegatives: maxNarrowing.filter(r => !r.excused && r.intended).map(r => r.name),
    stillTooWide: maxNarrowing.filter(r => r.excused && !r.intended).map(r => r.name) },
  tolerantNarrowing: { rows: narrowed,
    keepsObservedCase: Boolean(narrowed.find(r => r.name.startsWith("наблюдавшаяся"))?.excused),
    falseNegatives: narrowed.filter(r => !r.excused && r.intended).map(r => r.name),
    stillTooWide: narrowed.filter(r => r.excused && !r.intended).map(r => r.name) },
  observedMessage: observed,
  // SEXTANT просил положительный контроль «наблюдаемого отменённого prefetch».
  // В записанном событии relatedRsc пуст: сопоставления с rscRequests не было.
  // Значит требование «докажи prefetch по rscRequests» тоже отвергло бы
  // наблюдавшийся случай — улики для классификации в событии нет.
  observedRelatedRsc: [],
  prefetchEvidenceAvailableInObservedEvent: false,
  prefetchNarrowingWouldRejectObservedCase: true,
  engineAgnostic: !/webkit|name\s*===/.test(condition),
  requiresPrefetchEvidence: /prefetch|purpose|sec-purpose/i.test(condition),
  liveWebKitNotRun: true,
};
writeFileSync(join(out, "expected-page-errors-predicate.json"), JSON.stringify(report, null, 2) + "\n");
for (const r of rows) console.log(`${r.excused ? "EXCUSED" : "KEPT   "} intent=${r.intended ? "excuse" : "keep  "} ${r.matchesIntent ? "ok  " : "GAP "} ${r.name}`);
console.log(JSON.stringify({ revision: head, tooWide: report.tooWide, tooNarrow: report.tooNarrow,
  maxNarrowingBreaksObservedCase: report.maxNarrowing.breaksObservedCase,
  maxNarrowingFalseNegatives: report.maxNarrowing.falseNegatives,
  tolerantKeepsObservedCase: report.tolerantNarrowing.keepsObservedCase,
  tolerantStillTooWide: report.tolerantNarrowing.stillTooWide, engineAgnostic: report.engineAgnostic,
  requiresPrefetchEvidence: report.requiresPrefetchEvidence }, null, 2));
