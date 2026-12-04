/**
 * R77. Какие популяции, невидимые моему DOM-зонду, реально держат load?
 *
 * Контекст: на хосте всё перечисляемое сошлось (скрипты, листы, картинки,
 * шрифты, кадры, медиа), сетевой лог Playwright пуст, но readyState остаётся
 * interactive. Значит держатель — вне того, что я перечисляю. Здесь четыре
 * кандидата проверяются живьём, каждый со счётчиком состоявшегося перехвата.
 *
 * Продукт не меняется. Отрицательный результат без состоявшегося перехвата —
 * UNMEASURED, а не «не держит» (D79).
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { LOAD_PROBE_EXPRESSION } from "../../../../../scripts/lib/load-diagnostics.mjs";
import { localBuildId, verifyServedBuild } from "../../../../../scripts/lib/build-identity.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R77_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r77-hidden-"));
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium" });
const rows = [];
const stall = () => new Promise(resolve => setTimeout(resolve, 30000));

async function scenario(name, pattern, inject) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const intercepted = [];
  const outstanding = new Set();
  page.on("request", r => outstanding.add(r.url()));
  page.on("requestfinished", r => outstanding.delete(r.url()));
  page.on("requestfailed", r => outstanding.delete(r.url()));
  if (pattern) await page.route(pattern, r => { intercepted.push(r.request().url()); return stall(); });
  if (inject) await page.addInitScript(inject);
  let threw = false;
  try { await page.goto(`${base}${route}`, { waitUntil: "load", timeout: 6000 }); } catch { threw = true; }
  await page.waitForTimeout(200);
  const probe = await page.evaluate(LOAD_PROBE_EXPRESSION);
  const dom = await page.evaluate(() => ({
    inputImage: document.querySelectorAll('input[type="image"]').length,
    svgImage: document.querySelectorAll("image").length,
    shadowHosts: [...document.querySelectorAll("*")].filter(n => n.shadowRoot).length,
    images: document.images.length,
    elementCount: document.querySelectorAll("*").length,
    inputComplete: [...document.querySelectorAll('input[type="image"]')].map(n => ({ complete: n.complete, src: n.src.split("/").pop() })),
    shadowHostTags: [...document.querySelectorAll("*")].filter(n => n.shadowRoot).map(n => n.tagName.toLowerCase()),
  }));
  const row = {
    name, gotoThrew: threw, intercepted: intercepted.length,
    outstandingAtProbe: [...outstanding].map(u => u.split("/").pop().slice(0, 40)),
    loadFired: probe.loadFired, readyState: probe.readyState,
    suspected: probe.suspected, countSuspected: probe.countSuspected,
    hiddenBlocking: probe.hiddenBlocking, hiddenHolders: probe.hiddenHolders,
    declared: probe.declared, recorded: probe.recorded, dom,
  };
  rows.push(row);
  console.log(`${name}: ran=${intercepted.length > 0} loadFired=${row.loadFired} countSuspected=${JSON.stringify(row.countSuspected)} declared=${JSON.stringify(row.declared)} recorded=${JSON.stringify(row.recorded)} outstanding=${row.outstandingAtProbe.length}`);
  await page.close();
}

const addOnReady = code => `(() => { const add = () => { ${code} }; if (document.body) add(); else document.addEventListener("DOMContentLoaded", add); })()`;

await scenario("healthy", null, null);

// Отсоединённая картинка: new Image() без включения в документ.
await scenario("detached-image-stalled", "**/r77-detached.png", addOnReady(`
  const img = new Image(); img.src = "/r77-detached.png"; window.__r77 = img;
`));

// input[type=image]: держит load и НЕ входит в document.images.
await scenario("input-image-stalled", "**/r77-input.png", addOnReady(`
  const i = document.createElement("input"); i.type = "image"; i.src = "/r77-input.png";
  document.body.appendChild(i);
`));

// SVG <image>: не совпадает с селектором img.
await scenario("svg-image-stalled", "**/r77-svg.png", addOnReady(`
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const im = document.createElementNS(ns, "image");
  im.setAttribute("href", "/r77-svg.png"); im.setAttribute("width", "10"); im.setAttribute("height", "10");
  svg.appendChild(im); document.body.appendChild(svg);
`));

// Картинка внутри shadow-корня: querySelectorAll её не видит.
await scenario("shadow-image-stalled", "**/r77-shadow.png", addOnReady(`
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  const img = document.createElement("img"); img.src = "/r77-shadow.png";
  root.appendChild(img); document.body.appendChild(host);
`));

await browser.close();
const get = name => rows.find(r => r.name === name);
const verdict = name => {
  const row = get(name);
  if (!row || row.intercepted === 0) return "UNMEASURED";
  return row.loadFired === false ? "HOLDS_LOAD" : "DOES_NOT_HOLD_LOAD";
};
// R79 / W52: контроль обязан доказать, какую сборку он мерил. Чужая сборка
// делает вывод о продукте неизмеренным, а не «подтверждённым».
const buildIdentity = await verifyServedBuild(base, localBuildId());
const report = {
  base, route, engine: "chromium", webkit: "NOT RUN locally",
  buildIdentity,
  productClaimsValid: buildIdentity.matches === true,
  question: "Which populations invisible to the DOM probe actually delay the load event?",
  rows,
  verdicts: {
    detachedImage: verdict("detached-image-stalled"),
    inputImage: verdict("input-image-stalled"),
    svgImage: verdict("svg-image-stalled"),
    shadowImage: verdict("shadow-image-stalled"),
  },
  healthyNamesNothing: get("healthy")?.suspected.length === 0,
  // Проверяется уже поставленный прибор, а не только гипотеза.
  shipped: {
    // W48: complete у input[type=image] отсутствует — наблюдение без притязания.
    inputImageObservedUnmeasured: get("input-image-stalled")?.hiddenBlocking?.inputImages?.incomplete === null
      && !get("input-image-stalled")?.suspected.includes("inputImages"),
    shadowImageNamed: get("shadow-image-stalled")?.suspected.includes("shadowImages") ?? null,
    svgObservedNotClaimed: (get("svg-image-stalled")?.hiddenBlocking?.svgImages?.total ?? 0) > 0
      && !get("svg-image-stalled")?.suspected.includes("svgImages"),
    // Отсоединённую картинку из DOM не видно вовсе — её ловит транспорт.
    detachedInvisibleToDom: (get("detached-image-stalled")?.hiddenHolders ?? []).length === 0,
    detachedSeenByTransport: (get("detached-image-stalled")?.outstandingAtProbe ?? []).length > 0,
    // На здоровой статье есть настоящий shadow-корень next-route-announcer:
    // наблюдение публикуется, держатель не называется.
    healthyObservesButNamesNothing: (get("healthy")?.hiddenBlocking?.shadowRoots?.total ?? 0) > 0
      && get("healthy")?.suspected.length === 0,
  },
  note: "A candidate may only be published as a holder if this control says HOLDS_LOAD. R76 withdrew two claims that failed exactly this test.",
};
writeFileSync(join(out, "hidden-populations.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report.verdicts, null, 2));
console.log(JSON.stringify(report.shipped, null, 2));
