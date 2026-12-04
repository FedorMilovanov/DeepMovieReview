/**
 * R81 / W55 — держит ли load НЕЗАВЕРШЕННОЕ ленивое изображение?
 *
 * Наблюдение на хосте (job 144796538603, Actual AT macos-15, моя голова 913164d):
 *   loadFired false, readyState interactive, documentAge 90056,
 *   suspected [], fontHolders [], hiddenHolders [], pending шрифтов [],
 *   НО imageCount 30 и lazyIncomplete 30.
 *
 * Мой прибор считает держателями только eager-изображения (`declared.images`
 * = eager.length = 0), поэтому тридцать незавершённых ленивых узлов вообще не
 * попадают в арифметику. Это слепое пятно, а не доказанный держатель.
 *
 * Прямой опыт: страница с ленивым изображением, ответ которого НЕ завершается.
 * Если load не наступает — популяция держит load и прибор обязан её считать.
 * Если наступает — популяция не держит, и это записывается как опровержение.
 *
 * Запуск: node docs/supermax/AUDITS/evidence/round81/lazy-image-holder.mjs
 */
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const port = Number(process.env.R81_LAZY_PORT ?? 3499);
const base = `http://127.0.0.1:${port}`;
const held = new Set();
let imageRequests = 0;

const page = (loading, inViewport) => `<!doctype html><html><head><meta charset="utf-8"><title>lazy</title></head>
<body><h1>lazy image holder</h1>
${inViewport ? "" : '<div style="height:4000px">spacer</div>'}
<img id="target" src="/slow.png" loading="${loading}" width="40" height="40" alt="target">
<script>window.__load=false;addEventListener('load',()=>{window.__load=true;});</script>
</body></html>`;

const server = createServer((request, response) => {
  const url = new URL(request.url, base);
  if (url.pathname === "/slow.png") {
    imageRequests++;
    // Ответ НАЧИНАЕТСЯ и не завершается: узел остаётся !complete.
    response.writeHead(200, { "content-type": "image/png", "content-length": "100000" });
    response.write(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    held.add(response);
    return;
  }
  const loading = url.searchParams.get("loading") === "eager" ? "eager" : "lazy";
  const inViewport = url.searchParams.get("viewport") === "in";
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(page(loading, inViewport));
});
await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", args: ["--no-sandbox"] });
const rows = [];
try {
  for (const variant of [
    { loading: "lazy", viewport: "out", label: "lazy offscreen" },
    { loading: "lazy", viewport: "in", label: "lazy IN viewport" },
    { loading: "eager", viewport: "out", label: "eager offscreen (positive control)" },
  ]) {
    const loading = variant.loading;
    imageRequests = 0;
    const context = await browser.newContext();
    const pageHandle = await context.newPage();
    await pageHandle.goto(`${base}/?loading=${loading}&viewport=${variant.viewport}`, { waitUntil: "commit" });
    // Наблюдаем load прямо, а не выводим из readyState.
    await pageHandle.waitForTimeout(3000);
    const observed = await pageHandle.evaluate(() => {
      const image = document.getElementById("target");
      return {
        loadFired: window.__load === true,
        readyState: document.readyState,
        imageComplete: image.complete,
        imageLoading: image.loading,
        naturalWidth: image.naturalWidth,
        documentImages: document.images.length,
        lazyIncomplete: [...document.images].filter(i => !i.complete && i.loading === "lazy").length,
        eagerDeclared: [...document.images].filter(i => i.loading !== "lazy").length,
      };
    });
    rows.push({ case: variant.label, loading, viewport: variant.viewport, imageRequests, ...observed,
      holdsLoad: observed.loadFired === false && imageRequests > 0 });
    await context.close();
  }
} finally {
  for (const response of held) { try { response.destroy(); } catch { /* уже закрыт */ } }
  await browser.close();
  server.close();
}

const lazy = rows.find(row => row.case === "lazy offscreen");
const lazyIn = rows.find(row => row.case === "lazy IN viewport");
const eager = rows.find(row => row.loading === "eager");
const report = {
  measuredAt: new Date().toISOString(),
  engine: `Chromium ${browser.version()}`,
  // R81. Эти поля раньше были дописаны в JSON руками и пропали при первом же
  // повторном прогоне: прибор перезаписал улику. Область вывода принадлежит
  // прибору, а не файлу — иначе она теряется вместе с перезапуском.
  engineScope: "Chromium only: WebKit is not installed in this sandbox",
  safariVerdict: "UNKNOWN — the hosted failure is Safari, and the refutation above does not transfer to it",
  codeChanged: false,
  mutationSet: "none: W55 changed no code, so there is nothing to mutate; the test locks the recorded refutation and the instrument's eager-only rule",
  hostedObservation: { job: "144796538603", loadFired: false, documentAge: 90056, imageCount: 30, lazyIncomplete: 30, declaredImages: 0, suspected: [] },
  instrumentGap: "declared.images counts only eager nodes, so incomplete lazy images never enter countSuspected",
  rows,
  offscreenVerdict: lazy.imageRequests === 0
    ? "LAZY_IMAGE_NEVER_FETCHED_OFFSCREEN"
    : (lazy.holdsLoad ? "LAZY_IMAGE_HOLDS_LOAD" : "LAZY_IMAGE_DOES_NOT_HOLD_LOAD"),
  inViewportVerdict: lazyIn.imageRequests === 0
    ? "LAZY_IN_VIEWPORT_NOT_FETCHED"
    : (lazyIn.holdsLoad ? "LAZY_IN_VIEWPORT_HOLDS_LOAD" : "LAZY_IN_VIEWPORT_DOES_NOT_HOLD_LOAD"),
  eagerControl: eager.holdsLoad ? "EAGER_HOLDS_LOAD" : "EAGER_DOES_NOT_HOLD_LOAD",
};
report.verdict = report.inViewportVerdict;
// Прибор считает только eager: держатель в поле зрения остаётся невидимым.
report.instrumentBlindSpotConfirmed = report.inViewportVerdict === "LAZY_IN_VIEWPORT_HOLDS_LOAD"
  && lazyIn.eagerDeclared === 0 && lazyIn.lazyIncomplete > 0;
writeFileSync(new URL("./lazy-image-holder.json", import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ offscreen: report.offscreenVerdict, inViewport: report.inViewportVerdict,
  eagerControl: report.eagerControl, blindSpot: report.instrumentBlindSpotConfirmed,
  rows: rows.map(r => ({ case: r.case, requests: r.imageRequests, loadFired: r.loadFired, eagerDeclared: r.eagerDeclared, lazyIncomplete: r.lazyIncomplete })) }, null, 2));
