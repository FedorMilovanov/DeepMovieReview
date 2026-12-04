/**
 * R70 / W34 — пустой ли список подозреваемых на здоровой странице, ВСЕГДА.
 *
 * Первый прогон калиброванного зонда дал на здоровой странице
 * `countSuspected: ["scripts"]` при `loadFired: true`. Одиночный прогон ничего
 * не доказывает, поэтому здесь N повторов с записью причин каждого срабатывания.
 *
 * Продукт не меняется. Читается поставляемое выражение зонда.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { LOAD_PROBE_EXPRESSION } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R70_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r70-repeat-"));
const route = "/films/the-truman-show/article?spoilers=major";
const repeats = Number(process.env.R70_REPEATS ?? 12);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];

const DETAIL = `(() => {
  const names = new Set(performance.getEntriesByType('resource').map(e => e.name));
  return [...document.querySelectorAll('script[src]')].map(s => ({
    src: s.src.split('/').pop(), noModule: s.noModule, recorded: names.has(s.src),
    async: s.async, defer: s.defer, inHead: s.parentElement ? s.parentElement.tagName : null }));
})()`;

for (let i = 1; i <= repeats; i += 1) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${base}${route}`, { waitUntil: "load", timeout: 30000 });
  await page.waitForTimeout(250);
  const probe = await page.evaluate(LOAD_PROBE_EXPRESSION);
  const nodes = await page.evaluate(DETAIL);
  const unrecorded = nodes.filter(n => !n.recorded && !n.noModule);
  const row = {
    attempt: i, loadFired: probe.loadFired, sizeReporting: probe.sizeReporting,
    declared: probe.declared, recorded: probe.recorded,
    countSuspected: probe.countSuspected, suspected: probe.suspected,
    missingScripts: probe.missingScripts, zeroResponseCount: probe.zeroResponseCount,
    unrecordedNonNomodule: unrecorded,
    hintOnHealthyPage: probe.countSuspected.length > 0 || probe.suspected.length > 0,
  };
  rows.push(row);
  console.log(`#${i} loadFired=${row.loadFired} declared=${JSON.stringify(row.declared)} recorded=${JSON.stringify(row.recorded)} countSuspected=${JSON.stringify(row.countSuspected)} unrecorded=${JSON.stringify(unrecorded.map(n => n.src))}`);
  await page.close();
}

const fired = rows.filter(r => r.hintOnHealthyPage);
const report = {
  baseUrl: base, route, outDir: out, browser: browser.version(), repeats, rows,
  firedCount: fired.length,
  firedOnLoadFiredTrue: fired.filter(r => r.loadFired === true).length,
  allAttemptsLoadFired: rows.every(r => r.loadFired === true),
  distinctUnrecordedNames: [...new Set(fired.flatMap(r => r.unrecordedNonNomodule.map(n => n.src)))],
  verdict: fired.length === 0
    ? "no hint on a healthy page in this sample"
    : "the count hint fires on a healthy page with load already fired — a false positive, intermittent or not",
  sampleIsNotProofOfAbsence: true,
};
writeFileSync(join(out, "healthy-hint-repeatability.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ repeats, firedCount: report.firedCount,
  firedOnLoadFiredTrue: report.firedOnLoadFiredTrue, allAttemptsLoadFired: report.allAttemptsLoadFired,
  distinctUnrecordedNames: report.distinctUnrecordedNames }, null, 2));
await browser.close();
