/**
 * R53 / D64 — one load diagnostic, two transports.
 *
 * Two independent WebKit implementations now fail the same way on this product's
 * heavy documents: native Safari on macOS never reaches `readyState === complete`
 * on /making within 90 s (D57/D60, run 46905120054), and Playwright WebKit on
 * ubuntu never reaches `load` on /article?spoilers=major within 30 s
 * (mobile-path-audit.mjs:228, same run). Chromium and Firefox pass both routes.
 *
 * The Safari probe already answers the useful questions: did the load event fire
 * at all, what kind of navigation was this, and is anything still unfinished. The
 * Playwright path threw a bare timeout with none of that. This module holds the
 * single browser-side expression both transports read, so the two cannot drift,
 * and wraps `page.goto` so the diagnostic is collected ONLY on the failure path.
 *
 * It never retries, never changes a timeout, never relaxes a wait condition and
 * never replaces the original error: the original message and frames survive,
 * with the diagnostic appended.
 */

/**
 * The one read-only browser-side probe. Returns a plain object.
 *
 * R53 / D65 — measured blind spot. Resource Timing does NOT enumerate in-flight
 * requests: a planted stalled <script src> and a stalled stylesheet both produced
 * `resources: []`, `images: []` and `loadFired: false` in Chromium 153, which is
 * exactly the payload the live macOS Safari failure returned. An empty resource
 * list therefore never proved "nothing is pending" (the R51 conclusion was too
 * strong). `declared` counts the load-blocking subresources the document asks
 * for, `recorded` counts what Resource Timing has actually recorded per kind, and
 * `suspected` names the kinds where the first exceeds the second.
 *
 * `suspected` is a HINT, not proof: a cached, preloaded or duplicate URL can make
 * the two counts differ without anything being in flight. Lazy images are
 * excluded from the blocking counts and reported separately, because a planted
 * stalled lazy image did NOT block load (loadFired stayed true).
 */
export const LOAD_PROBE_EXPRESSION = `(() => {
  const short = n => String(n).split('/').pop().slice(0, 60);
  const entries = performance.getEntriesByType('resource');
  const resources = entries.filter(e => e.responseEnd === 0).slice(0, 5).map(e => ({ name: short(e.name), type: e.initiatorType }));
  const all = [...document.images];
  const eager = all.filter(i => i.loading !== 'lazy');
  const images = eager.filter(i => !i.complete).slice(0, 5).map(i => ({ src: short(i.currentSrc || i.src), loading: i.loading }));
  // R63 / W21. Measured root cause of the false 'suspected: [scripts]' hint:
  // <script src nomodule> is counted by querySelectorAll but a module-supporting
  // browser never fetches it, so Resource Timing can never record it. On the
  // integration candidate every healthy page therefore reported declared 12 /
  // recorded 10 and suspected ['scripts'] with loadFired true — the hint fired by
  // construction, which is why the WebKit receipt looked like it named a cause.
  // The exclusion is CONDITIONAL: an engine without module support does fetch
  // nomodule scripts and they do block load, so there they stay counted. The
  // excluded count is reported, never silently dropped.
  const supportsModules = typeof HTMLScriptElement !== 'undefined' && 'noModule' in HTMLScriptElement.prototype;
  const allScriptNodes = [...document.querySelectorAll('script[src]')];
  const noModuleSkipped = supportsModules ? allScriptNodes.filter(s => s.noModule === true).length : 0;
  const scriptNodes = supportsModules ? allScriptNodes.filter(s => s.noModule !== true) : allScriptNodes;
  const scriptElements = scriptNodes.slice(0, 4).map(s => ({ src: short(s.src), type: s.type || 'classic', async: !!s.async, defer: !!s.defer }));
  const recordedNames = new Set(entries.map(e => e.name));
  const missingScripts = scriptNodes.filter(s => s.src && !recordedNames.has(s.src)).slice(0, 4).map(s => short(s.src));
  // R63: D57 forbids naming a FINISHED resource as a holder. The field added in
  // 71d6e10 listed every script entry, finished ones included, which broke that
  // invariant (test 'native Safari readiness timeout names the holder' failed on
  // that commit). Only unfinished script resources are holders.
  const scriptResources = entries.filter(e => e.initiatorType === 'script' && e.responseEnd === 0).slice(0, 4).map(e => short(e.name));
  const styleNodes = [...document.querySelectorAll('link[rel~="stylesheet"][href]')];
  const declared = { scripts: scriptNodes.length, styles: styleNodes.length, images: eager.length };
  const count = t => entries.filter(e => e.initiatorType === t).length;
  // R63 / W21, second and third measured causes of a wrong 'suspected' hint:
  //  * a preloaded script is recorded with initiatorType 'link', never 'script'
  //    (measured: 2_xf99yxhp4od.js), so counting by initiatorType undercounts and
  //    reports a stall that is not there;
  //  * counting styles as ALL 'link' + 'css' entries overcounts (measured 12
  //    recorded against 4 declared), which would HIDE a genuinely stalled
  //    stylesheet — a false negative, the more dangerous direction.
  // Both sides now count the same thing: declared URLs that Resource Timing has
  // recorded at all. The initiatorType breakdown is kept as a separate diagnostic
  // so the old reading is still available and nothing is silently dropped.
  const recordedByUrl = nodes => nodes.filter(n => {
    const url = n.src || n.href;
    return url && recordedNames.has(url);
  }).length;
  const recorded = { scripts: recordedByUrl(scriptNodes), styles: recordedByUrl(styleNodes), images: count('img') };
  const initiatorCounts = { script: count('script'), link: count('link'), css: count('css') };
  // R72 / W38. The first COMPLETE real-Safari payload (check 144011542082 on
  // 0e16fc6, /films/the-truman-show/making) shows the blind spot exactly:
  // declared == recorded {scripts 10, styles 2, images 1}, network empty,
  // domContentLoaded 597ms, loadEventStart 0, readyState interactive. Every
  // declared node is recorded and load STILL never fires, so neither the count
  // hint nor (after W36) the size observation can name a holder. The probe never
  // enumerated the OTHER elements that block load, nor published readyState, nor
  // the initiator types beyond script/link/css — 9 of those 28 entries were
  // invisible. These are OBSERVATIONS, never holder claims: they exist so the
  // next real-engine failure is addressable instead of merely unexplained.
  const readyState = document.readyState;
  const initiatorTypes = {};
  for (const entry of entries) {
    const type = entry.initiatorType || 'unknown';
    initiatorTypes[type] = (initiatorTypes[type] ?? 0) + 1;
  }
  // R76 / W42. W38 counted only elements carrying src/data. That was MY gap:
  // an iframe with srcdoc, or one created without src, has neither and still
  // delays the load event, and video/audio were not enumerated at all. Both
  // hosted transports refute the font hypothesis (fontFaces loaded 6 /
  // unloaded 6, pending [], fontHolders []), so the remaining load-blocking
  // populations must be visible rather than filtered out.
  // R77 / W46. Четыре популяции держат load и невидимы счётчику: замерено
  // живьём, у каждой loadFired false при declared == recorded и
  // countSuspected []. Это отсоединённая new Image(), input[type=image],
  // SVG <image> и картинки внутри shadow-корня. Здесь публикуются три
  // DOM-видимые; отсоединённые считает W47, потому что из DOM их не видно.
  // Держателем считается только то, где движок прямо говорит 'не готово'
  // (complete === false). У SVG <image> такого свойства нет — наблюдение.
  const hiddenBlocking = {};
  const hiddenHolders = [];
  const censusOf = root => {
    const inputs = [...root.querySelectorAll('input[type="image"]')];
    const svgImages = [...root.querySelectorAll('image')];
    const images = [...root.querySelectorAll('img')];
    // R77 / W48. Замерено живьём: у input[type=image] в Chromium 153 свойства
    // complete НЕТ вовсе (undefined), хотя запрос висит и load не наступает.
    // Мой юнит-контроль выдумывал complete false — фейк солгал. Отсутствие
    // показания — null (UNMEASURED), а не ноль, и держателем это не считается.
    const inputCompleteSupported = inputs.some(n => typeof n.complete === 'boolean');
    // Пустая популяция измерена vacuously: ноль, а не UNMEASURED. null значит
    // «элементы есть, но движок не отвечает».
    const inputIncomplete = inputs.length === 0 ? 0
      : inputCompleteSupported ? inputs.filter(n => n.complete === false).length : null;
    return {
      inputImages: { total: inputs.length, incomplete: inputIncomplete },
      svgImages: { total: svgImages.length, withHref: svgImages.filter(n => n.getAttribute('href') || n.getAttribute('xlink:href')).length },
      images: { total: images.length, incomplete: images.filter(n => n.complete === false).length },
    };
  };
  try {
    const top = censusOf(document);
    if (top.inputImages.total > 0) {
      hiddenBlocking.inputImages = top.inputImages;
      if (top.inputImages.incomplete > 0) hiddenHolders.push('inputImages');
    }
    if (top.svgImages.total > 0) hiddenBlocking.svgImages = top.svgImages;
  } catch (e) { hiddenBlocking.censusError = String((e && e.message) || e); }
  // Shadow-корни: querySelectorAll сквозь них не ходит. Обход ограниченной
  // глубины; если предел достигнут, это публикуется, а не скрывается.
  try {
    const hosts = [];
    let truncated = false;
    const walk = (root, depth) => {
      if (depth > 4) { truncated = true; return; }
      const nodes = [...root.querySelectorAll('*')];
      // R77 / W49. Предел 4000 обрывал обход на живой статье (5387 элементов)
      // и не публиковал НИЧЕГО: shadow-картинка была, а перепись молчала.
      // Предел поднят, и усечение публикуется даже когда хостов не найдено.
      if (nodes.length > 20000) { truncated = true; return; }
      for (const node of nodes) {
        if (!node.shadowRoot) continue;
        if (hosts.length >= 50) { truncated = true; return; }
        hosts.push(node.shadowRoot);
        walk(node.shadowRoot, depth + 1);
      }
    };
    walk(document, 0);
    if (hosts.length > 0 || truncated) {
      const inner = hosts.map(censusOf);
      const sum = key => inner.reduce((acc, row) => acc + row[key].total, 0);
      const sumIncomplete = key => inner.some(row => row[key].incomplete === null)
        ? null : inner.reduce((acc, row) => acc + row[key].incomplete, 0);
      hiddenBlocking.shadowRoots = {
        total: hosts.length, truncated,
        inputImages: { total: sum('inputImages'), incomplete: sumIncomplete('inputImages') },
        svgImages: { total: sum('svgImages') },
        images: { total: sum('images'), incomplete: sumIncomplete('images') },
      };
      if (sumIncomplete('images') > 0) hiddenHolders.push('shadowImages');
      if (sumIncomplete('inputImages') > 0) hiddenHolders.push('shadowInputImages');
    }
  } catch (e) { hiddenBlocking.shadowError = String((e && e.message) || e); }

  // R76 / W43. Two holder claims were tried here and BOTH failed their live
  // controls, so neither is shipped as a claim:
  //  - a stalled iframe navigation leaves the initial about:blank document,
  //    whose readyState is 'complete'; measured pending 0 while loadFired was
  //    false, i.e. contentDocument.readyState cannot see a pending navigation;
  //  - a video with networkState 2 (NETWORK_LOADING) did NOT hold load at all:
  //    measured loadFired true with pending 1.
  // The populations stay as OBSERVATIONS. A count plus loadFired false is a
  // useful address for a reader; a claim this probe cannot support is not.
  const otherBlocking = {};
  for (const selector of ['iframe', 'frame', 'object', 'embed']) {
    try {
      const nodes = [...document.querySelectorAll(selector)];
      if (nodes.length === 0) continue;
      const withSource = nodes.filter(n => n.src || n.data).length;
      let pending = 0, unmeasurable = 0;
      for (const node of nodes) {
        // Same-origin frame documents answer directly; a cross-origin one
        // throws and is UNMEASURED, never assumed complete.
        try {
          const doc = node.contentDocument;
          if (!doc) { unmeasurable += 1; continue; }
          if (doc.readyState !== 'complete') pending += 1;
        } catch (e) { unmeasurable += 1; }
      }
      otherBlocking[selector] = { total: nodes.length, withSource, withoutSource: nodes.length - withSource, pending, unmeasurable };
    } catch (e) {
      // R76 / W44. Раньше здесь был пустой catch «движок не поддерживает».
      // Мутация M93 показала, что он глотает и НАСТОЯЩУЮ ошибку кода: она
      // исчезала бесследно, и контроль выживал. Теперь сбой виден как error.
      otherBlocking[selector] = { error: String((e && e.message) || e) };
    }
  }
  // networkState 2 == NETWORK_LOADING: прямое утверждение движка, как и
  // FontFace.status. preload=none даёт 0 (EMPTY) и держателем не считается.
  for (const selector of ['video', 'audio']) {
    try {
      const nodes = [...document.querySelectorAll(selector)];
      if (nodes.length === 0) continue;
      const byNetworkState = {};
      let pending = 0;
      for (const node of nodes) {
        const state = Number.isFinite(node.networkState) ? node.networkState : 'unknown';
        byNetworkState[state] = (byNetworkState[state] ?? 0) + 1;
        if (state === 2) pending += 1;
      }
      otherBlocking[selector] = { total: nodes.length, byNetworkState, pending };
    } catch (e) { otherBlocking[selector] = { error: String((e && e.message) || e) }; }
  }
  const nav = performance.getEntriesByType('navigation')[0] || null;
  const loadFired = nav ? nav.loadEventStart > 0 : null;
  // R70 / W34. The count hint answers 'what is holding the load event'. When load
  // has ALREADY fired nothing is holding it, so the hint has no subject.
  // Measured: 3 of 12 healthy loads reported countSuspected ['scripts'] with
  // loadFired true — Next.js injects async chunk scripts after load, and such a
  // node neither blocks load nor is ever recorded (no entry at all, 250 ms on).
  // The arithmetic is preserved as countSuspectedRaw; only the hint is gated.
  const countSuspectedRaw = Object.keys(declared).filter(k => declared[k] > recorded[k]);
  // Подавляем ТОЛЬКО когда достоверно знаем, что load наступил. Неизвестное
  // состояние не должно глушить подсказку — это скрыло бы держателя.
  const countSuspected = loadFired === true ? [] : countSuspectedRaw;
  // R69 / W32. W27 named a cancelled holder from the Playwright network log, but
  // the Apple Events transport (safari-desktop.mjs, Actual AT) has no such log:
  // on 18053f6 it again reported suspected [] with loadFired false. Measured in
  // Chromium: a CANCELLED request is recorded with responseEnd > 0 and all three
  // sizes 0, while an empty-but-successful 200 and a cached hit both carry
  // transferSize > 0. That signal lives INSIDE the page, so both transports see
  // it. Cross-origin entries without Timing-Allow-Origin also report zeros, so
  // they are excluded rather than guessed at (UNMEASURED, not cleared).
  const sameOrigin = u => { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  // R70 / W33. The zero-size signal above was measured on Chromium only, and on
  // real WebKit it produced a FALSE POSITIVE: CI run 47025851304 at 23210bc
  // reported network {pending: [], failed: [], nonOk: []} while zeroResponse
  // named five resources (3 stylesheets, 2 scripts) and suspected became
  // ['styles','scripts']. WebKit does not populate these sizes the way Chromium
  // does, so 'all sizes zero' carries no information there.
  // The signal is therefore CALIBRATED: it is trusted only when this engine
  // demonstrably reports a non-zero size for some same-origin entry. Otherwise
  // the reading is UNMEASURED and names nothing — an empty hint is honest, a
  // fabricated holder is not.
  const sameOriginEntries = entries.filter(e => sameOrigin(e.name));
  const styleUrls = new Set(styleNodes.map(n => n.href));
  const scriptUrls = new Set(scriptNodes.map(n => n.src));
  const imageUrls = new Set(eager.map(i => i.currentSrc || i.src));
  const kindOf = u => (styleUrls.has(u) ? 'styles' : scriptUrls.has(u) ? 'scripts' : imageUrls.has(u) ? 'images' : null);
  const nonZero = e => e.transferSize > 0 || e.encodedBodySize > 0 || e.decodedBodySize > 0;
  const sizesPopulated = sameOriginEntries.some(nonZero);
  const sizeReporting = sameOriginEntries.length === 0 ? 'no-same-origin-entries' : sizesPopulated ? 'populated' : 'all-zero-unmeasured';
  // R72 / W36. W33 calibrated per PAGE and still failed on real WebKit: run
  // 47032730207 at 0e16fc6 reported zeroResponseCount 13 with network
  // {pending: [], failed: [], nonOk: []}. So this engine DOES report a non-zero
  // size somewhere (the page-level calibrator passed) while reporting zeros for
  // the resources it named. The W33 fixture had encoded my HYPOTHESIS that every
  // entry is zero — not the observed shape; the recorded payload was cut exactly
  // before sizeReporting, and I pinned a guess as if it were a measurement.
  // Two calibration attempts failed on the one engine I cannot run locally
  // (cdn.playwright.dev is unreachable). A third guess would be the same error.
  // Therefore the size signal NO LONGER NAMES HOLDERS AT ALL. It is published as
  // an observation, with per-kind reporting counts so a future run on a real
  // engine can decide whether it can ever be trusted. On Chromium the cancelled
  // request was already named by the Playwright network log before W32 existed,
  // so nothing that worked is lost; on WebKit only the false positive is lost.
  const sizeReportingByKind = {};
  for (const entry of sameOriginEntries) {
    const kind = kindOf(entry.name) ?? 'unattributed';
    const row = sizeReportingByKind[kind] ?? (sizeReportingByKind[kind] = { entries: 0, nonZero: 0, zero: 0 });
    row.entries += 1;
    if (nonZero(entry)) row.nonZero += 1;
    else if (entry.responseEnd > 0) row.zero += 1;
  }
  // R74 / W40. Measured on real Safari 27.2 (check 144330671738 at 312c023):
  // styles {entries 2, nonZero 0}, scripts {entries 10, nonZero 0},
  // unattributed {entries 9, nonZero 8}. EVERY declared stylesheet and script
  // reports zero sizes; the only population that reports sizes at all is the
  // one the probe never named. That settles the per-kind question R72 left
  // open, and it points the next question at these nine entries: with
  // declared == recorded, otherBlocking empty and loadEventStart 0, nothing
  // the probe enumerates holds this load. Name them, bounded, as observations.
  // R75 / W41. W40 named the unattributed population and it turned out to be
  // PRELOADED WEBFONTS (check 144343609168 at 725691f: inter-latin.woff2,
  // inter-cyrillic.woff2, oswald-latin.woff2, oswald-cyrillic.woff2,
  // jetbrains-mono-latin.woff2, all link-initiated). Fonts are the one
  // load-blocking population 'declared' never counted — it covers scripts,
  // styles and images only. Resource Timing does not enumerate in-flight
  // requests (R53 / D65), so 'declared == recorded' can hold while a font is
  // still being fetched and holds load.
  //
  // FontFace.status is a DIRECT statement by the engine that a face is loading,
  // not an inference from a size — which is why it may name a holder where the
  // retracted size signal could not. Absent API is UNMEASURED (null), never 0.
  const fontSet = document.fonts ?? null;
  let fontFaces = null, fontPending = [];
  if (fontSet && typeof fontSet.forEach === 'function') {
    const byStatus = {};
    let total = 0;
    fontSet.forEach(face => {
      total += 1;
      const status = String(face.status ?? 'unknown');
      byStatus[status] = (byStatus[status] ?? 0) + 1;
      if (status === 'loading' || status === 'error') {
        if (fontPending.length < 5) fontPending.push({ family: String(face.family ?? ''), status });
      }
    });
    fontFaces = { total, byStatus, setStatus: String(fontSet.status ?? 'unknown'), pending: fontPending };
  }
  // Держателем называется только незавершённая загрузка лица — прямой факт
  // движка. Ошибка лица load не держит, поэтому она наблюдение, а не держатель.
  const fontHolders = fontFaces && (fontFaces.byStatus.loading ?? 0) > 0 ? ['fonts'] : [];
  const unattributedEntries = sameOriginEntries.filter(e => kindOf(e.name) === null).slice(0, 5)
    .map(e => ({ name: short(e.name), type: e.initiatorType, responseEnd: Math.round(e.responseEnd), sizesReported: nonZero(e) }));
  const unattributedCount = sameOriginEntries.filter(e => kindOf(e.name) === null).length;
  const zeroResponseAll = sameOriginEntries.filter(e => e.responseEnd > 0 &&
    e.transferSize === 0 && e.encodedBodySize === 0 && e.decodedBodySize === 0);
  const zeroResponse = zeroResponseAll.slice(0, 5).map(e => ({ name: short(e.name), type: e.initiatorType, kind: kindOf(e.name), responseEnd: Math.round(e.responseEnd) }));
  const zeroResponseCount = zeroResponseAll.length;
  const sameOriginEntryCount = sameOriginEntries.length;
  // Держателями называет только то, что не зависит от движка: подсчёт узлов,
  // уже отсечённый по наступившему load. Нулевые размеры — наблюдение, не вывод.
  // W34 правило то же: молчим ТОЛЬКО при достоверно наступившем load.
  const suspected = loadFired === true ? [] : [...new Set([...countSuspected, ...fontHolders, ...hiddenHolders])];
  const round = v => (typeof v === 'number' ? Math.round(v) : null);
  // R72 / W37. Both times the discriminating field was cut off: the annotation
  // limit is 3400 chars and sizeReporting sat AFTER the bulk arrays, so the one
  // value that would have shown the truth never reached the reader. The
  // conclusion now precedes the evidence it summarises.
  // R78 / W50. Прямые факты о документе вместо вывода из loadEventStart.
  let loadEvents = null;
  try {
    if (typeof __dmrLoadEvents !== 'undefined' && Array.isArray(__dmrLoadEvents)) {
      loadEvents = __dmrLoadEvents.slice(0, 24);
    }
  } catch (e) { loadEvents = null; }
  let prerendering = null;
  try { prerendering = typeof document.prerendering === 'boolean' ? document.prerendering : null; } catch (e) { prerendering = null; }
  // visibilityState сознательно не публикуется: он второстепенен для load,
  // а бюджет аннотации нет. Порог не поднимался ради моего добавления.
  const documentAge = typeof performance.now === 'function' ? round(performance.now()) : null;

  return { loadFired, suspected, countSuspected, countSuspectedRaw,
    loadEvents, documentAge, prerendering,
    sizeSignal: 'observation-only', sizeReporting, sizeReportingByKind, zeroResponseCount, sameOriginEntryCount,
    readyState, initiatorTypes, otherBlocking, unattributedCount, unattributedEntries,
    fontFaces, fontHolders, hiddenBlocking, hiddenHolders,
    declared, recorded,
    navigation: nav ? { type: nav.type, responseEnd: round(nav.responseEnd), domContentLoaded: round(nav.domContentLoadedEventEnd), loadEventStart: round(nav.loadEventStart), loadEventEnd: round(nav.loadEventEnd) } : null,
    zeroResponse,
    resources, images, scriptElements, scriptResources, missingScripts, noModuleSkipped, supportsModules, initiatorCounts, resourceCount: entries.length, imageCount: all.length,
    lazyIncomplete: all.filter(i => !i.complete && i.loading === 'lazy').length };
})()`;
/**
 * R78 / W50. Все перечислимые популяции на хосте исчерпаны: pendingAllCount 0
 * по всем типам, кадры и медиа отсутствуют, шрифты загружены, обход shadow
 * дошёл до конца — а load не наступает. Значит пора наблюдать САМО событие,
 * а не выводить его из популяций (D81).
 *
 * Скрипт пассивный: два слушателя и массив меток. Он не оборачивает ни один
 * конструктор и не меняет поведение продукта. Каждое новое окно получает свой
 * пустой массив, поэтому переиспользование страницы не накапливает мусор.
 * Отсутствие записи — null (UNMEASURED), а не «события не было».
 */
export const LOAD_EVENT_RECORDER = `(() => {
  if (typeof window === 'undefined' || window.__dmrLoadEvents) return;
  const marks = [];
  window.__dmrLoadEvents = marks;
  const stamp = (type, state) => {
    try {
      if (marks.length >= 24) return;
      marks.push({ type, state: state ?? null, t: Math.round(performance.now()) });
    } catch (e) { /* метка не важнее страницы */ }
  };
  try {
    document.addEventListener('readystatechange', () => stamp('readystatechange', document.readyState));
    window.addEventListener('DOMContentLoaded', () => stamp('DOMContentLoaded'));
    window.addEventListener('load', () => stamp('load'));
    window.addEventListener('pageshow', event => stamp('pageshow', event && event.persisted ? 'persisted' : 'fresh'));
    stamp('installed', document.readyState);
  } catch (e) { /* движок без слушателей — записи не будет, это видно как null */ }
})();`;

/** The same expression as an Apple Events payload (Safari reads a JSON string). */
export const LOAD_PROBE_JSON = `JSON.stringify(${LOAD_PROBE_EXPRESSION})`;

/** Load-blocking request types mapped onto the declared/recorded counter kinds. */
const HOLDER_KIND = { script: "scripts", stylesheet: "styles", image: "images" };
const LOAD_BLOCKING = new Set(["document", "script", "stylesheet", "image", "font"]);

/**
 * R68 / W27. A cancelled request is still RECORDED by Resource Timing, so the
 * count-based hint alone reports `suspected: []` on a page whose load event never
 * fires. Measured on CI run 47011653915 at 5ddfbe2, mobile-webkit:
 * declared styles 3 == recorded styles 3, `loadFired: false`, `loadEventStart: 0`,
 * while `network.failed` named `3sc2qf8kb0emd.css` "Load request cancelled".
 * The in-page probe cannot see the Playwright network log, so the union is taken
 * here. The count hint is preserved as `countSuspected`; nothing is dropped.
 */
export function nameLoadHolders(payload) {
  if (!payload || typeof payload !== "object") return payload;
  const network = payload.network && typeof payload.network === "object" ? payload.network : {};
  const collect = (list, state) => (Array.isArray(list) ? list : [])
    .filter(entry => LOAD_BLOCKING.has(entry?.type))
    .map(entry => ({
      kind: HOLDER_KIND[entry?.type] ?? null, type: entry.type, url: entry?.url ?? null,
      state, error: entry?.error ?? null, status: entry?.status ?? null,
    }));
  const holders = [
    ...collect(network.failed, "failed"),
    ...collect(network.nonOk, "nonOk"),
    ...collect(network.pending, "pending"),
  ];
  // R69 / W32: the in-page probe now publishes its own countSuspected and already
  // unions the zero-response signal. Prefer that reading; fall back to the older
  // shape so a payload from a previous revision is still understood.
  const countSuspected = Array.isArray(payload.countSuspected) ? payload.countSuspected
    : Array.isArray(payload.suspected) ? payload.suspected : [];
  const inPage = Array.isArray(payload.suspected) ? payload.suspected : [];
  const suspected = [...new Set([...countSuspected, ...inPage, ...holders.map(h => h.kind).filter(Boolean)])];
  return { ...payload, countSuspected, suspected, holders };
}

/** One annotation must still carry the original failure around the payload. */
export const LOAD_DIAGNOSTIC_LIMIT = 1200;

export function formatLoadDiagnostics(value) {
  const json = JSON.stringify(value ?? null);
  return json.length <= LOAD_DIAGNOSTIC_LIMIT ? json : `${json.slice(0, LOAD_DIAGNOSTIC_LIMIT - 1)}…`;
}

/**
 * Read the probe from a Playwright page. A page that crashed or closed cannot be
 * probed; that is reported as `probeError`, never as an empty or healthy result.
 */
export async function readLoadDiagnostics(page) {
  try {
    return await page.evaluate(LOAD_PROBE_EXPRESSION);
  } catch (error) {
    return { probeError: String(error?.message ?? error) };
  }
}

/**
 * R83 / W59. Сравнимая база на пути УСПЕХА — по явному запросу вызывающего.
 *
 * На `c3988b2` один и тот же маршрут с одним и тем же кодом ждал load в трёх
 * движках: Chromium и Firefox прошли, WebKit упал; нативный Safari упал так же.
 * Но сравнить показания было НЕЧЕМ: диагностика снималась только при отказе,
 * поэтому у прошедшего движка не осталось ни одного числа. Каждый хостовый
 * провал оказывался несравнимым сам по себе.
 *
 * База пишется ТОЛЬКО при `baseline: true`, читается ПОСЛЕ разрешения goto и
 * потому не может повлиять на то, наступил ли load. Хранятся лишь счётчики,
 * а не массивы: бюджет аннотации отказа (LOAD_DIAGNOSTIC_LIMIT) не меняется.
 */
export const LOAD_BASELINE_LIMIT = 12;
const loadBaselines = [];

export function resetLoadBaselines() { loadBaselines.length = 0; }

export function loadBaselineSnapshot() { return loadBaselines.map(entry => ({ ...entry })); }

/** Только счётчики: то же самое, что публикается при отказе, но без массивов. */
export function compactLoadBaseline(diagnostics, { url, waitUntil, elapsedMs }) {
  const source = diagnostics && typeof diagnostics === "object" ? diagnostics : {};
  const kinds = source.sizeReportingByKind && typeof source.sizeReportingByKind === "object" ? source.sizeReportingByKind : null;
  return {
    route: String(url).replace(/^https?:\/\/[^/]+/, "").slice(-70),
    waitUntil: waitUntil ?? "load",
    elapsedMs: Number.isFinite(elapsedMs) ? Math.round(elapsedMs) : null,
    loadFired: source.loadFired ?? null,
    readyState: source.readyState ?? null,
    zeroResponseCount: source.zeroResponseCount ?? null,
    sameOriginEntryCount: source.sameOriginEntryCount ?? null,
    sizeReportingByKind: kinds,
    probeError: source.probeError ?? null,
  };
}

export function recordLoadBaseline(entry) {
  loadBaselines.push(entry);
  if (loadBaselines.length > LOAD_BASELINE_LIMIT) loadBaselines.shift();
  return entry;
}

/**
 * `page.goto` with a failure-path diagnostic. The success path stays untouched
 * unless the caller explicitly asks for a comparable baseline; the response is
 * returned as-is and `waitUntil`/`timeout` are passed through unchanged.
 */
const recorderInstalled = new WeakSet();

export async function gotoWithLoadDiagnostics(page, url, options = {}) {
  // R78 / W50. Регистратор ставится один раз на страницу и до goto, чтобы
  // метки существовали к моменту отказа. absence API — не ошибка: тогда
  // loadEvents останется null, и это будет видно как неизмеренность.
  if (typeof page?.addInitScript === "function" && !recorderInstalled.has(page)) {
    try { await page.addInitScript({ content: LOAD_EVENT_RECORDER }); recorderInstalled.add(page); }
    catch { /* нет возможности поставить — прибор это опубликует как null */ }
  }
  const pending = new Map();
  const failed = [];
  const nonOk = [];
  const loadBlocking = new Set(["document", "script", "stylesheet", "image", "font"]);
  const describeRequest = request => {
    const type = typeof request?.resourceType === "function" ? request.resourceType() : "unknown";
    const rawUrl = typeof request?.url === "function" ? request.url() : "";
    return { type, url: String(rawUrl).split("/").pop().slice(0, 60) };
  };
  // R77 / W47. loadBlocking — это МОЙ список типов, то есть догадка о том,
  // что держит load. Всё, что в него не попало, исчезало из наблюдения.
  // Теперь незавершённые запросы публикуются целиком, с типом; право называть
  // держателя по-прежнему есть только у проверенных типов.
  const outstanding = new Map();
  // R79 / W51. Полная перепись запросов, включая завершённые: сравнивается с
  // числом записей Resource Timing на странице. Наблюдение, а не притязание.
  let requestCount = 0;
  const onRequest = request => {
    const detail = describeRequest(request);
    requestCount += 1;
    outstanding.set(request, detail);
    if (loadBlocking.has(detail.type)) pending.set(request, detail);
  };
  const onRequestFinished = request => { outstanding.delete(request); pending.delete(request); };
  const onRequestFailed = request => {
    const detail = describeRequest(request);
    outstanding.delete(request);
    pending.delete(request);
    if (!loadBlocking.has(detail.type)) return;
    const failure = typeof request.failure === "function" ? request.failure() : null;
    failed.push({ ...detail, error: failure?.errorText ?? null });
  };
  const onResponse = response => {
    const status = response.status();
    if (status < 400) return;
    const detail = describeRequest(response.request());
    if (loadBlocking.has(detail.type)) nonOk.push({ ...detail, status });
  };
  // Вторая навигация внутри ожидаемой и дерево фреймов: то, чего в DOM уже
  // может не быть. Считается только main frame, дочерние не путаются.
  let navigations = 0;
  const onFrameNavigated = frame => {
    try { if (typeof page.mainFrame === "function" ? frame === page.mainFrame() : true) navigations += 1; }
    catch { navigations += 1; }
  };
  const canObserve = typeof page.on === "function";
  if (canObserve) {
    page.on("framenavigated", onFrameNavigated);
    page.on("request", onRequest);
    page.on("requestfinished", onRequestFinished);
    page.on("requestfailed", onRequestFailed);
    page.on("response", onResponse);
  }
  try {
    const started = Date.now();
    // `baseline` — наш флаг, а не параметр Playwright: в goto он не уходит.
    const gotoOptions = { ...options };
    delete gotoOptions.baseline;
    const response = await page.goto(url, gotoOptions);
    // База снимается ПОСЛЕ разрешения goto: на наступление load не влияет.
    if (options.baseline === true) {
      try {
        recordLoadBaseline(compactLoadBaseline(await readLoadDiagnostics(page),
          { url, waitUntil: options.waitUntil, elapsedMs: Date.now() - started }));
      } catch { /* база не должна ронять успешный переход */ }
    }
    return response;
  } catch (error) {
    const original = error instanceof Error ? error : new Error(String(error));
    const diagnostics = await readLoadDiagnostics(page);
    const all = [...outstanding.values()];
    const pendingByType = {};
    for (const detail of all) pendingByType[detail.type] = (pendingByType[detail.type] ?? 0) + 1;
    const network = { pending: [...pending.values()].slice(0, 4), failed: failed.slice(0, 4), nonOk: nonOk.slice(0, 4),
      pendingAll: all.slice(0, 8), pendingAllCount: all.length, pendingByType, navigations,
      requestCount };
    // Дерево фреймов собирается отдельно: сбой чтения не должен рушить
    // диагностику, но и не должен выглядеть как «фреймов нет».
    let frames = null;
    try {
      if (typeof page.frames === "function") {
        frames = page.frames().slice(0, 8).map(frame => ({
          url: String(typeof frame.url === "function" ? frame.url() : "").slice(-60),
          detached: typeof frame.isDetached === "function" ? frame.isDetached() : null,
        }));
      }
    } catch (error) { frames = { error: String((error && error.message) || error) }; }
    // Однодокументные переходы отделяются от документов арифметикой двух
    // прямых наблюдений; при отсутствии меток — null, а не выдуманный ноль.
    const marks = diagnostics && typeof diagnostics === "object" ? diagnostics.loadEvents : null;
    const starts = Array.isArray(marks) ? marks.filter(mark => mark && mark.type === "installed").length : null;
    network.documentStarts = starts;
    network.sameDocumentNavigations = starts === null ? null : navigations - starts;
    const payload = nameLoadHolders(diagnostics && typeof diagnostics === "object" ? { network, frames, ...diagnostics } : { network, frames, diagnostics });
    const message = `${original.message}\nNavigation diagnostics (awaited ${options.waitUntil ?? "load"}): ${formatLoadDiagnostics(payload)}`;
    const stackTail = original.stack ? original.stack.split("\n").slice(1).join("\n") : "";
    original.message = message;
    original.stack = stackTail ? `${message}\n${stackTail}` : message;
    throw original;
  } finally {
    if (canObserve && typeof page.off === "function") {
      page.off("framenavigated", onFrameNavigated);
      page.off("request", onRequest);
      page.off("requestfinished", onRequestFinished);
      page.off("requestfailed", onRequestFailed);
      page.off("response", onResponse);
    }
  }
}
