/**
 * R76 / W42 — кадры без источника и медиа: положительные контроли.
 *
 * Оба хостовых транспорта на 015aeae опровергли шрифтовую гипотезу:
 * fontFaces {loaded 6, unloaded 6}, pending [], fontHolders []. Значит держатель
 * load — не шрифт. W38 считал только элементы с src/data, и это был МОЙ пробел:
 * iframe со srcdoc или без src тоже держит load, а video/audio не перечислялись
 * вовсе. Здесь обе популяции проверяются живьём, а не рассуждением.
 *
 * Продукт не меняется. WebKit локально NOT RUN.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { LOAD_PROBE_EXPRESSION } from "../../../../../scripts/lib/load-diagnostics.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R76_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r76-block-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];

async function scenario(name, setup, timeout = 6000) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const injected = [];
  if (setup) await setup(page, injected);
  let threw = false;
  try { await page.goto(`${base}${route}`, { waitUntil: "load", timeout }); } catch { threw = true; }
  await page.waitForTimeout(200);
  const probe = await page.evaluate(LOAD_PROBE_EXPRESSION);
  const row = {
    name, gotoThrew: threw, injected: injected.length,
    loadFired: probe.loadFired, readyState: probe.readyState,
    suspected: probe.suspected, countSuspected: probe.countSuspected,
    fontHolders: probe.fontHolders,
    otherBlocking: probe.otherBlocking,
    fontFaces: probe.fontFaces ? probe.fontFaces.byStatus : null,
  };
  rows.push(row);
  console.log(`${name}: threw=${threw} injected=${injected.length} loadFired=${row.loadFired} suspected=${JSON.stringify(row.suspected)} blocking=${JSON.stringify(row.otherBlocking)}`);
  await page.close();
}

const stall = async () => { await new Promise(resolve => setTimeout(resolve, 30000)); };

await scenario("healthy", null);

// Кадр без src: документ создаётся скриптом и остаётся незавершённым.
await scenario("iframe-srcdoc-stalled", async (page, injected) => {
  await page.route("**/r76-frame-probe", route => { injected.push(route.request().url()); return stall(); });
  await page.addInitScript(() => {
    const add = () => {
      const f = document.createElement("iframe");
      f.setAttribute("src", "/r76-frame-probe");
      document.body.appendChild(f);
    };
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
  });
});

// Медиа с зависшим источником: networkState должен стать NETWORK_LOADING.
await scenario("video-stalled", async (page, injected) => {
  await page.route("**/r76-media-probe.mp4", route => { injected.push(route.request().url()); return stall(); });
  await page.addInitScript(() => {
    const add = () => {
      const v = document.createElement("video");
      v.setAttribute("src", "/r76-media-probe.mp4");
      v.setAttribute("preload", "auto");
      document.body.appendChild(v);
    };
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
  });
});

// Отменённый кадр: держать load он не должен.
await scenario("iframe-aborted", async (page, injected) => {
  await page.route("**/r76-frame-probe", route => { injected.push(route.request().url()); return route.abort("failed"); });
  await page.addInitScript(() => {
    const add = () => {
      const f = document.createElement("iframe");
      f.setAttribute("src", "/r76-frame-probe");
      document.body.appendChild(f);
    };
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
  });
});

await browser.close();

const get = name => rows.find(r => r.name === name);
const healthy = get("healthy"), frame = get("iframe-srcdoc-stalled"), video = get("video-stalled"), aborted = get("iframe-aborted");
const report = {
  base, route, engine: "chromium", webkit: "NOT RUN locally",
  rows,
  healthyNamesNothing: healthy ? healthy.suspected.length === 0 : null,
  frameScenarioRan: frame ? frame.injected > 0 : null,
  stalledFrameHoldsLoad: frame?.injected ? frame.loadFired === false : null,
  // W43: оба вывода опровергнуты этим же зондом и сняты. Проверяется, что
  // наблюдение есть, а ложного держателя нет.
  stalledFrameObservedNotClaimed: frame?.injected ? (frame.otherBlocking?.iframe?.total ?? 0) > 0 && !frame.suspected.includes("iframe") : null,
  stalledFrameReadyStateIsUseless: frame?.injected ? frame.otherBlocking?.iframe?.pending === 0 : null,
  stalledFrameInvisibleToCountHint: frame?.injected ? frame.countSuspected.length === 0 : null,
  videoScenarioRan: video ? video.injected > 0 : null,
  stalledVideoNetworkLoading: video?.injected ? (video.otherBlocking?.video?.pending ?? 0) > 0 : null,
  stalledVideoDoesNotHoldLoad: video?.injected ? video.loadFired === true : null,
  stalledVideoObservedNotClaimed: video?.injected ? !video.suspected.includes("video") : null,
  abortedFrameNotClaimed: aborted?.injected ? !aborted.suspected.includes("iframe") : null,
  fontsNeverClaimedOnAnyScenario: rows.every(r => !r.suspected.includes("fonts")),
};
writeFileSync(join(out, "blocking-elements.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({
  healthyNamesNothing: report.healthyNamesNothing,
  frameScenarioRan: report.frameScenarioRan,
  stalledFrameHoldsLoad: report.stalledFrameHoldsLoad,
  stalledFrameObservedNotClaimed: report.stalledFrameObservedNotClaimed,
  stalledFrameReadyStateIsUseless: report.stalledFrameReadyStateIsUseless,
  stalledFrameInvisibleToCountHint: report.stalledFrameInvisibleToCountHint,
  videoScenarioRan: report.videoScenarioRan,
  stalledVideoNetworkLoading: report.stalledVideoNetworkLoading,
  stalledVideoDoesNotHoldLoad: report.stalledVideoDoesNotHoldLoad,
  stalledVideoObservedNotClaimed: report.stalledVideoObservedNotClaimed,
  abortedFrameNotClaimed: report.abortedFrameNotClaimed,
  fontsNeverClaimedOnAnyScenario: report.fontsNeverClaimedOnAnyScenario,
}, null, 2));
