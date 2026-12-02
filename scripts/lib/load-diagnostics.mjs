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
  const scriptNodes = [...document.querySelectorAll('script[src]')];
  const scriptElements = scriptNodes.slice(0, 4).map(s => ({ src: short(s.src), type: s.type || 'classic', async: !!s.async, defer: !!s.defer }));
  const recordedNames = new Set(entries.map(e => e.name));
  const missingScripts = scriptNodes.filter(s => s.src && !recordedNames.has(s.src)).slice(0, 4).map(s => short(s.src));
  const scriptResources = entries.filter(e => e.initiatorType === 'script').slice(0, 4).map(e => short(e.name));
  const styles = document.querySelectorAll('link[rel~="stylesheet"][href]').length;
  const declared = { scripts: scriptNodes.length, styles, images: eager.length };
  const count = t => entries.filter(e => e.initiatorType === t).length;
  const recorded = { scripts: count('script'), styles: count('link') + count('css'), images: count('img') };
  const suspected = Object.keys(declared).filter(k => declared[k] > recorded[k]);
  const nav = performance.getEntriesByType('navigation')[0] || null;
  const round = v => (typeof v === 'number' ? Math.round(v) : null);
  return { resources, images, scriptElements, scriptResources, missingScripts, resourceCount: entries.length, imageCount: all.length,
    lazyIncomplete: all.filter(i => !i.complete && i.loading === 'lazy').length,
    declared, recorded, suspected,
    loadFired: nav ? nav.loadEventStart > 0 : null,
    navigation: nav ? { type: nav.type, responseEnd: round(nav.responseEnd), domContentLoaded: round(nav.domContentLoadedEventEnd), loadEventStart: round(nav.loadEventStart), loadEventEnd: round(nav.loadEventEnd) } : null };
})()`;
/** The same expression as an Apple Events payload (Safari reads a JSON string). */
export const LOAD_PROBE_JSON = `JSON.stringify(${LOAD_PROBE_EXPRESSION})`;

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
 * `page.goto` with a failure-path diagnostic. The success path is untouched: no
 * probe is read, the response is returned as-is, and the caller's options —
 * including `waitUntil` and `timeout` — are passed through unchanged.
 */
export async function gotoWithLoadDiagnostics(page, url, options = {}) {
  const pending = new Map();
  const failed = [];
  const nonOk = [];
  const loadBlocking = new Set(["document", "script", "stylesheet", "image", "font"]);
  const describeRequest = request => {
    const type = typeof request?.resourceType === "function" ? request.resourceType() : "unknown";
    const rawUrl = typeof request?.url === "function" ? request.url() : "";
    return { type, url: String(rawUrl).split("/").pop().slice(0, 60) };
  };
  const onRequest = request => {
    const detail = describeRequest(request);
    if (loadBlocking.has(detail.type)) pending.set(request, detail);
  };
  const onRequestFinished = request => pending.delete(request);
  const onRequestFailed = request => {
    const detail = describeRequest(request);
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
  const canObserve = typeof page.on === "function";
  if (canObserve) {
    page.on("request", onRequest);
    page.on("requestfinished", onRequestFinished);
    page.on("requestfailed", onRequestFailed);
    page.on("response", onResponse);
  }
  try {
    return await page.goto(url, options);
  } catch (error) {
    const original = error instanceof Error ? error : new Error(String(error));
    const diagnostics = await readLoadDiagnostics(page);
    const network = { pending: [...pending.values()].slice(0, 4), failed: failed.slice(0, 4), nonOk: nonOk.slice(0, 4) };
    const payload = diagnostics && typeof diagnostics === "object" ? { network, ...diagnostics } : { network, diagnostics };
    const message = `${original.message}\nNavigation diagnostics (awaited ${options.waitUntil ?? "load"}): ${formatLoadDiagnostics(payload)}`;
    const frames = original.stack ? original.stack.split("\n").slice(1).join("\n") : "";
    original.message = message;
    original.stack = frames ? `${message}\n${frames}` : message;
    throw original;
  } finally {
    if (canObserve && typeof page.off === "function") {
      page.off("request", onRequest);
      page.off("requestfinished", onRequestFinished);
      page.off("requestfailed", onRequestFailed);
      page.off("response", onResponse);
    }
  }
}
