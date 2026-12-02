/**
 * R63 / W21 — диагноз случая WebKit «DOMContentLoaded есть, load нет».
 *
 * WebKit в этой среде недоступен (бинарника нет, CDN Playwright заблокирован),
 * поэтому это НЕ воспроизведение отказа. Это два проверяемых утверждения:
 *   1. Негативный контроль подсказки `suspected`: если в Chromium тоже
 *      declared.scripts > recorded.scripts при loadFired=true, то подсказка
 *      не отличает зависший запрос от нормального состояния и не является
 *      доказательством причины.
 *   2. Структурный кандидат: ленивые картинки внутри закрытого <details>
 *      (UA ставит content-visibility:hidden на его содержимое). Их состояние
 *      измеряется без прокрутки и после ожидания.
 *
 * Продукт не меняется. Порог и таймауты аудита не меняются.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { LOAD_PROBE_EXPRESSION } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R63_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r63-load-"));
const executablePath = process.env.CHROME_BIN ?? "/tmp/chromium";
const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

const imageFacts = `(() => {
  const inClosedDetails = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (p.tagName === "DETAILS" && !p.open) return true;
    }
    return false;
  };
  const hiddenAncestor = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const cv = getComputedStyle(p).contentVisibility;
      if (cv && cv !== "visible") return { tag: p.tagName.toLowerCase(), cls: String(p.className).slice(0, 40), contentVisibility: cv };
    }
    return null;
  };
  return [...document.images].map((i) => {
    const r = i.getBoundingClientRect();
    return {
      src: String(i.currentSrc || i.src).split("/").pop().slice(0, 48),
      loading: i.loading, decoding: i.decoding, complete: i.complete,
      naturalWidth: i.naturalWidth,
      inClosedDetails: inClosedDetails(i),
      hiddenAncestor: hiddenAncestor(i),
      inViewport: r.bottom > 0 && r.top < innerHeight && r.width > 0,
    };
  });
})()`;

const report = { engine: "chromium", baseUrl: base, outDir: out, note: "WebKit недоступен; это негативный контроль подсказки и структурный замер, не воспроизведение отказа", routes: [] };

for (const level of ["major", "full"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const url = `${base}/films/the-truman-show/article?spoilers=${level}`;
  let gotoError = null;
  try {
    await page.goto(url, { waitUntil: "load", timeout: 30000 });
  } catch (error) {
    gotoError = String(error?.message ?? error).slice(0, 300);
  }
  const immediate = await page.evaluate(LOAD_PROBE_EXPRESSION);
  // R63: их новая версия прибора называет недостающие скрипты по имени. Проверяю,
  // что это за запросы в Chromium, где load прошёл: если они завершены нормально,
  // подсказка «declared > recorded» не признак зависания.
  const requestLog = [];
  page.on("requestfinished", (r) => requestLog.push({ url: String(r.url()).split("/").pop().slice(0, 60), type: r.resourceType(), outcome: "finished" }));
  page.on("requestfailed", (r) => requestLog.push({ url: String(r.url()).split("/").pop().slice(0, 60), type: r.resourceType(), outcome: "failed", error: r.failure()?.errorText ?? null }));
  const imagesImmediate = await page.evaluate(imageFacts);
  await page.waitForTimeout(8000);
  const afterWait = await page.evaluate(LOAD_PROBE_EXPRESSION);
  const imagesAfterWait = await page.evaluate(imageFacts);
  const lazy = imagesAfterWait.filter((i) => i.loading === "lazy");
  const row = {
    level, url, gotoError,
    immediate: { loadFired: immediate.loadFired, declared: immediate.declared, recorded: immediate.recorded, suspected: immediate.suspected, lazyIncomplete: immediate.lazyIncomplete, imageCount: immediate.imageCount, navigation: immediate.navigation },
    afterWait: { loadFired: afterWait.loadFired, declared: afterWait.declared, recorded: afterWait.recorded, suspected: afterWait.suspected, lazyIncomplete: afterWait.lazyIncomplete },
    lazyTotal: lazy.length,
    lazyInClosedDetails: lazy.filter((i) => i.inClosedDetails).length,
    lazyWithHiddenAncestor: lazy.filter((i) => i.hiddenAncestor).length,
    lazyIncompleteInViewport: lazy.filter((i) => !i.complete && i.inViewport).length,
    lazyStillIncompleteAfter8s: lazy.filter((i) => !i.complete).map((i) => ({ src: i.src, inClosedDetails: i.inClosedDetails, hiddenAncestor: i.hiddenAncestor, inViewport: i.inViewport })),
    changedByWait: imagesImmediate.filter((i) => !i.complete).length - imagesAfterWait.filter((i) => !i.complete).length,
    missingScripts: immediate.missingScripts ?? null,
    // Куда именно делся «недостающий» скрипт: ищем его имя среди ВСЕХ записей
    // Resource Timing, а не только среди initiatorType === "script".
    missingScriptAttributes: await page.evaluate((names) => {
      const nodes = [...document.querySelectorAll("script[src]")];
      return (names ?? []).map((name) => {
        const node = nodes.find((n) => String(n.src).includes(name));
        if (!node) return { name, found: false };
        return { name, found: true,
          noModule: node.noModule === true || node.hasAttribute("nomodule"),
          type: node.getAttribute("type"), async: node.async, defer: node.defer,
          parent: node.parentElement?.tagName?.toLowerCase() ?? null,
          parentHidden: node.parentElement ? node.parentElement.hidden === true : null,
          inTemplate: !!node.closest("template"),
          attributeNames: [...node.attributes].map((a) => a.name) };
      });
    }, immediate.missingScripts ?? []),
    missingScriptEntries: await page.evaluate((names) => {
      const entries = performance.getEntriesByType("resource");
      return (names ?? []).map((name) => ({
        name,
        matches: entries.filter((e) => String(e.name).endsWith("/" + name) || String(e.name).includes(name))
          .map((e) => ({ initiatorType: e.initiatorType, responseEnd: Math.round(e.responseEnd), duration: Math.round(e.duration), transferSize: e.transferSize ?? null })),
      }));
    }, immediate.missingScripts ?? []),
    scriptElements: immediate.scriptElements ?? null,
    scriptResources: immediate.scriptResources ?? null,
    requestsObservedAfterProbe: requestLog.slice(0, 12),
  };
  report.routes.push(row);
  console.log(`${level}: loadFired=${immediate.loadFired} declared=${JSON.stringify(immediate.declared)} recorded=${JSON.stringify(immediate.recorded)} suspected=${JSON.stringify(immediate.suspected)}`);
  console.log(`   missingScriptAttributes=${JSON.stringify(row.missingScriptAttributes)}`);
  console.log(`   missingScriptEntries=${JSON.stringify(row.missingScriptEntries)}`);
  console.log(`   missingScripts=${JSON.stringify(row.missingScripts)} scriptElements=${JSON.stringify(row.scriptElements)}`);
  console.log(`   lazy total=${row.lazyTotal} inClosedDetails=${row.lazyInClosedDetails} hiddenAncestor=${row.lazyWithHiddenAncestor} incompleteInViewport=${row.lazyIncompleteInViewport} stillIncompleteAfter8s=${row.lazyStillIncompleteAfter8s.length} completedDuringWait=${row.changedByWait}`);
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "webkit-load-diagnosis.json"), JSON.stringify(report, null, 2) + "\n");
console.log(`written: ${join(out, "webkit-load-diagnosis.json")}`);
