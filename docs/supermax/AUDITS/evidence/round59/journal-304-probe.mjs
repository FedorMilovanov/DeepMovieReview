/**
 * R59 / D80 — bounded adversarial review of the integration patch 4497db4.
 *
 * Part A (real browser, protocol-correct server): does the patch weaken the
 * spoiler invariant on chromium? A 304 is only ever sent in answer to a conditional
 * request, as HTTP requires.
 *
 * Part B (the 304 branch itself, exercised through the real function with a stub
 * page): the branch re-fetches the source and never asserts the re-fetch's status
 * or body. A failed re-fetch (500 error page, 204 no content, or a different
 * document) satisfies `assert.doesNotMatch` vacuously while the document the reader
 * actually received carries the leak.
 *
 * Nothing here edits the candidate. The function is imported and exercised.
 */
import { createServer } from "node:http";
import { chromium } from "/home/user/DeepMovieReview/node_modules/playwright-core/index.mjs";
import { verifyJournalSelection } from "/tmp/wt-iris/scripts/lib/journal-audit.mjs";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const LEAK = "Фиджи";
const out = mkdtempSync(join(tmpdir(), "dmr-r59-journal-"));
const doc = (payload) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Журнал</title></head>
<body><div class="appShell"><main><h1>Журнал</h1>
<p class="observatoryPromise">Обещание</p><p class="observatoryIntro">Введение</p>
<a href="#films">Выбрать фильм</a></main>
<footer class="siteFooter"><p class="footerMeta">Опубликовано: 1 разбор</p></footer></div>
<script>self.__next_f.push([1,"${payload}"])</script></body></html>`;

const report = { candidateHead: "4497db4fc1737cb850fc110a130a5483e546479a", partA: [], partB: [] };

// ── Part A ────────────────────────────────────────────────────────────────────
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
try {
  for (const leak of [true, false]) {
    const body = doc(leak ? LEAK : "безопасно");
    const etag = '"journal-1"';
    const log = [];
    const server = createServer((req, res) => {
      // Protocol-correct: 304 only when the client asked conditionally and the tag matches.
      const conditional = req.headers["if-none-match"] === etag;
      log.push({ url: req.url, accept: req.headers.accept, conditional, answer: conditional ? 304 : 200 });
      if (conditional) { res.writeHead(304, { ETag: etag }); res.end(); return; }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ETag: etag, "Cache-Control": "no-cache, must-revalidate" });
      res.end(body);
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "load" });
    const nav = await page.goto(`${base}/`, { waitUntil: "load" });
    const navStatus = nav.status();
    const navText = await nav.text();
    let message = null;
    try { await verifyJournalSelection(page, base); } catch (e) { message = String(e.message ?? e).split("\n")[0].slice(0, 200); }
    const leakCaught = /later plot|standalone film frames/.test(message ?? "");
    report.partA.push({
      leakPlanted: leak, navigationStatusReportedByPlaywright: navStatus,
      navigationBodyLength: navText.length, navigationBodyHasLeak: /Фиджи/.test(navText),
      serverRequests: log, leakCaught, failureMessage: message,
      verdict: leakCaught === leak ? "AS_EXPECTED" : "FALSE_GREEN",
    });
    console.log(`A leak=${leak}: playwright navigation status=${navStatus}, body=${navText.length}B, leakCaught=${leakCaught} ${leakCaught === leak ? "AS_EXPECTED" : "*** FALSE_GREEN ***"}`);
    await ctx.close();
    await new Promise((r) => server.close(r));
  }
} finally { await browser.close(); }

// ── Part B ────────────────────────────────────────────────────────────────────
/** A stub page that satisfies every assertion before the spoiler check. */
function stubPage({ navigationStatus, fallbackStatus, fallbackBody }) {
  const locator = (selector) => ({
    count: async () => (selector === "main h1" ? 1 : selector === ".lensEvidenceFigure,.articleSection" ? 1 : 0),
    isVisible: async () => true,
    evaluateAll: async () => 0,
    innerText: async () => "Опубликовано: 1 разбор",
  });
  return {
    goto: async () => ({ status: () => navigationStatus, text: async () => doc(LEAK) }),
    locator,
    request: { get: async () => ({ status: () => fallbackStatus, ok: () => fallbackStatus >= 200 && fallbackStatus < 300, text: async () => fallbackBody }) },
  };
}

const cases = [
  { id: "B1", navigationStatus: 304, fallbackStatus: 200, fallbackBody: doc(LEAK), expectCaught: true,
    note: "повторный запрос 200 отдаёт настоящий документ с утечкой" },
  { id: "B2", navigationStatus: 304, fallbackStatus: 500, fallbackBody: "<html><body>502 Bad Gateway</body></html>", expectCaught: true,
    note: "повторный запрос упал: проверена страница ошибки, а не журнал" },
  { id: "B3", navigationStatus: 304, fallbackStatus: 204, fallbackBody: "", expectCaught: true,
    note: "повторный запрос без тела: исходник пуст" },
  { id: "B4", navigationStatus: 304, fallbackStatus: 200, fallbackBody: doc("безопасно"), expectCaught: true,
    note: "повторный запрос отдал ДРУГОЙ документ, не тот, что получил читатель" },
  { id: "B5", navigationStatus: 200, fallbackStatus: 500, fallbackBody: "ignored", expectCaught: true,
    note: "ветка 200: исходник берётся из навигации, повторный запрос не используется" },
];
for (const c of cases) {
  let message = null;
  try { await verifyJournalSelection(stubPage(c), "http://stub"); } catch (e) { message = String(e.message ?? e).split("\n")[0].slice(0, 200); }
  const leakCaught = /later plot|standalone film frames/.test(message ?? "");
  const passedSpoilerCheck = !leakCaught;
  report.partB.push({ ...c, leakCaught, passedSpoilerCheck, failureMessage: message,
    verdict: leakCaught === c.expectCaught ? "AS_EXPECTED" : "FALSE_GREEN" });
  console.log(`B ${c.id} nav=${c.navigationStatus} fallback=${c.fallbackStatus} -> leakCaught=${leakCaught} ${leakCaught === c.expectCaught ? "AS_EXPECTED" : "*** FALSE_GREEN ***"} (stopped at: ${message})`);
}
report.totals = {
  partA: report.partA.length, partAFalsGreen: report.partA.filter((r) => r.verdict === "FALSE_GREEN").length,
  partB: report.partB.length, partBFalseGreen: report.partB.filter((r) => r.verdict === "FALSE_GREEN").length,
};
writeFileSync(join(out, "journal-304-branch-probe.json"), JSON.stringify(report, null, 2) + "\n");
console.log(`\nA: ${report.totals.partA} cases, ${report.totals.partAFalsGreen} false green. B: ${report.totals.partB} cases, ${report.totals.partBFalseGreen} false green.`);
