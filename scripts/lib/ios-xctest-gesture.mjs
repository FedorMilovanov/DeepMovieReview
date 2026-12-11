import assert from "node:assert/strict";
import { inspect } from "node:util";
import { spawn, execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { workflowError } from "./audit-report.mjs";
import { promisify } from "node:util";
import { nativeArticlePath, nativeMenuRoutes, nativeMenuStages, nativeScenePath, selectNativeGestureAttachments, startNativeObservationProxy,
  validateNativeGestureTrace, validateNativeMenuSequence, validateNativeMenuTrace, validateNativeSceneTrace, validateNativeSpoilerTrace, validateXCTestSummary } from "./ios-gesture-probe.mjs";
import { parseArticleSectionIds } from "./ios-spoiler-observation.mjs";
import { collectTouchDiagnostics } from "./ios-touch-diagnostics.mjs";
import { normaliseSpace, stripScripts, stripTags } from "./html-scan.mjs";

// Real rendered route text, not injected test-only accessibility markers. The
// CI build opts into preview content, which has different index copy from public.
export const nativeRouteMarkers = Object.freeze({
  "/films": "Индекс предпросмотра",
  [`${nativeScenePath}/making`]: "поиск режиссёра и город",
});
export function validateNativeRouteMarker(html, marker) {
  assert.ok(normaliseSpace(stripTags(stripScripts(html))).includes(marker), `Native route marker is absent from rendered HTML: ${marker}`);
}
// Preserve the exact failing baseline and nested fetch cause. Never retry or
// accept cached/synthetic HTML when an independent production response fails.
export const NATIVE_BASELINE_TIMEOUT_MS = 60000;
// How long a baseline fetch may keep hitting a refused connection before it is a
// real failure. `next start` puts the listening socket up long before it can
// serve, so a single attempt that lands in that window is a race, not a defect.
export const NATIVE_BASELINE_ATTEMPTS = 20;
export const NATIVE_BASELINE_RETRY_MS = 300;
// Retry ONLY a connection-level failure. A 500, a non-HTML body or a missing
// marker is a real answer from a live server and must fail on the first attempt,
// exactly as before.
const refused = cause => ["ECONNREFUSED", "ECONNRESET", "ECONNABORTED", "UND_ERR_SOCKET", "EAI_AGAIN"].includes(cause?.cause?.code ?? cause?.code);
// `{ cause }` is preserved for programmatic readers, but the annotation only
// ever shows error.message, so the reason has to be in the text as well.
// A barrier URL carries a token that is a capability for the loopback proxy.
// It must not travel into an annotation: those are readable by anyone watching
// the pull request, and the run that made this necessary (48780366554) printed
// ?token=REDACTED-FIXTURE-NOT-A-SECRET verbatim. Everything else about the
// URL is exactly what triage needs, so redact the value and keep the shape.
export function redactBarrierToken(text) {
  return String(text ?? "").replace(/([?&]token=)[^&\s"')\]}]+/g, "$1<redacted>");
}

export function describeCause(cause) {
  if (!cause) return "no cause captured";
  const code = cause?.cause?.code ?? cause?.code;
  const message = cause?.cause?.message ?? cause?.message ?? String(cause);
  return code ? `${code}: ${message}` : message;
}
export async function nativeBaselineHtml(url, { request = fetch,
  attempts = NATIVE_BASELINE_ATTEMPTS, retryMs = NATIVE_BASELINE_RETRY_MS } = {}) {
  let lastRefusal;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await request(url, { signal: AbortSignal.timeout(NATIVE_BASELINE_TIMEOUT_MS) });
      assert.equal(response.status, 200, `Native baseline must be a real response: ${url}`);
      assert.match(response.headers.get("content-type") ?? "", /text\/html/i);
      return await response.text();
    } catch (cause) {
      // An assertion from inside the try above means the server answered and the
      // answer was wrong; that is never retried.
      if (cause?.code === "ERR_ASSERTION" || !refused(cause)) {
        // Measured on run 48479524981: the annotation read
        //   Native HTML baseline failed: http://127.0.0.1:3213/films/
        //     the-truman-show?spoilers=full
        // with no reason at all. The cause was attached and never printed,
        // because the annotation path reports error.message. A named URL and no
        // reason is exactly the shape this work exists to remove.
        throw new Error(`Native HTML baseline failed: ${url} (${describeCause(cause)})`, { cause });
      }
      lastRefusal = cause;
      if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, retryMs));
    }
  }
  // Exhausted: the server never accepted a connection. Report that as itself,
  // with the original cause preserved rather than flattened.
  throw new Error(`Native HTML baseline failed: ${url} (no connection after ${attempts} attempts over ${attempts * retryMs} ms; last: ${describeCause(lastRefusal)})`,
    { cause: lastRefusal });
}
async function routeMarkerBaseline(base, route, marker) {
  validateNativeRouteMarker(await nativeBaselineHtml(`${base}${route}`), marker);
}

// Wait for the observer to see the actual new menu document before XCTest taps.
// On bab389e the films tap arrived before that page's first menu-ready event.
// This is readiness only: the native event/state oracle remains unchanged.
export function nativeMenuBarrierReady({ stage, events, baseUrl, completedMenus }) {
  const index = nativeMenuStages.indexOf(stage);
  if (index < 0 || !Array.isArray(events) || !Array.isArray(completedMenus) || completedMenus.length !== index ||
    completedMenus.some((menu, i) => menu.route !== nativeMenuRoutes[i] || !menu.pageId || !Number.isFinite(menu.closed?.timestamp))) return false;
  const after = completedMenus.at(-1)?.closed.timestamp ?? -Infinity;
  const expected = new URL(nativeMenuRoutes[index], baseUrl).href;
  return events.some(event => {
    const rect = event.menu?.rect;
    return event.kind === "menu-ready" && event.url === expected && event.pageId &&
      !completedMenus.some(menu => menu.pageId === event.pageId) && Number.isFinite(event.timestamp) && event.timestamp > after &&
      event.lang === "ru" && event.width > 0 && event.width < 500 && event.height > 0 &&
      Number.isFinite(event.scrollY) && event.scrollY >= 0 && event.scrollY < 30 &&
      event.menu?.expanded === "false" && event.menu.navVisible === false && event.menu.navInert === true &&
      event.menu.hitContained === true && rect && rect.width > 0 && rect.height > 0 &&
      rect.left >= 0 && rect.top >= 0 && rect.right <= event.width + 1 && rect.bottom <= event.height + 1;
  });
}

// Synchronize the test runner with a distinct, actually observed FULL document.
// This is only a readiness barrier; all native inputs and state assertions remain
// mandatory. In 743ee06 XCTest found a stale rail and swiped the old document.
export function nativePageBarrierReady({ stage, events, baseUrl, completedMenus }) {
  if (!Array.isArray(events) || !Array.isArray(completedMenus) || completedMenus.length !== nativeMenuRoutes.length) return false;
  const lastMenu = completedMenus.at(-1);
  const scene = events.filter(event => event.kind === "scene-evidence-arrived" && Number.isFinite(event.timestamp)).at(-1);
  const after = stage === "gesture" ? lastMenu?.closed : stage === "spoiler" ? scene : null;
  if (!after || !Number.isFinite(after.timestamp)) return false;
  return events.some(event => {
    if (event.kind !== "ready" || !Number.isFinite(event.timestamp) || event.timestamp <= after.timestamp ||
      !event.pageId || completedMenus.some(menu => menu.pageId === event.pageId) || event.pageId === after.pageId ||
      event.lang !== "ru" || !(event.width > 0 && event.width < 500) || !(event.height > 0) ||
      !event.rail?.hitContained || event.rail.expanded !== "false" || event.spoiler?.fullSelected !== true ||
      event.spoiler.noneSelected !== false || !Array.isArray(event.sectionIds) || event.sectionIds.length < 2) return false;
    try {
      const url = new URL(event.url);
      return url.origin === baseUrl && url.pathname === nativeArticlePath && url.searchParams.getAll("spoilers").length === 1 &&
        url.searchParams.get("spoilers").toLowerCase() === "full";
    } catch { return false; }
  });
}

const exec = promisify(execFile);
const screenshotSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// A failed driver scenario stays failed, but an independent native test may
// still run once after the driver closes when the actual iOS session existed.
export function shouldRunGestureAfterDriverFailure(report, gestureReport) {
  return Boolean(report.failures.length && report.device?.state === "Booted" && report.capabilities &&
    gestureReport.phase === "not started" && gestureReport.attempted !== true);
}

// simctl can report its own CoreSimulator timeout even when the navigation
// subsequently completes. Do not infer success from that error or from XCTest
// alone: the complete, ordered, trusted scene trace is still mandatory. Other
// errors, missing events and failed UI tests remain failures.
function allowObservedSimctlTimeout(error) {
  if (!error) return;
  const detail = String(error.stderr ?? error.message ?? error);
  if (!/domain=NSPOSIXErrorDomain, code=60/.test(detail) || !/operation timed out/i.test(detail)) throw error;
}

// Initial setup occurs before XCTest starts: no interaction has been sent. If
// simctl itself times out and no home document arrived, permit one more URL
// opening (never a touch retry). A late first navigation may still race; the
// unchanged, strict menu oracle must prove one complete trace on one document.
export async function openInitialNativePage({ open, events, baseUrl, wait = delay }) {
  const attempts = [];
  const homeObserved = () => events.some(event => event.kind === "menu-ready" && event.url === `${baseUrl}/`);
  const inputObserved = () => events.some(event => typeof event.kind === "string" &&
    (event.kind.startsWith("touch") || event.kind.endsWith("-click")));
  for (let index = 0; index < 2; index++) {
    try {
      await open();
      attempts.push({ status: "completed" });
      return { attempts, status: index ? "setup-navigation-retried" : "completed" };
    } catch (error) {
      allowObservedSimctlTimeout(error);
      attempts.push({ status: "timeout", error: String(error.stderr ?? error.message ?? error) });
      if (inputObserved()) throw error;
      await wait(2000);
      if (inputObserved()) throw error;
      if (homeObserved()) return { attempts, status: "timed-out-home-observed" };
    }
  }
  // XCTest may still see a late navigation, but can pass only if the independent
  // observer subsequently validates all four complete menu interactions.
  return { attempts, status: "timed-out-awaiting-home-observation" };
}

// Diagnostic only: a completed simctl call is not proof that the target page
// arrived. Preserve its error even when XCTest fails before the success oracle.
export function simctlCommandOutcome(error) {
  if (!error) return { status: "completed" };
  const detail = [error.message, error.stderr].filter(Boolean).map(String).join("\n") || String(error);
  return { status: "failed", code: error.code ?? null, signal: error.signal ?? null,
    killed: error.killed === true, detail: detail.slice(-4000) };
}

export function validateMenuNavigationOutcome({ error, from, to, next, baseUrl }) {
  allowObservedSimctlTimeout(error);
  assert.ok(from?.closed && next && ["menu-ready", "ready"].includes(next.kind) &&
    next.pageId !== from.pageId && Number.isFinite(next.timestamp) && next.timestamp > from.closed.timestamp,
  "The next page must be a distinct document observed after the preceding menu closed");
  assert.equal(next.url, new URL(to, baseUrl).href, "The observed next document must be the requested route");
  return { status: error ? "simctl-timed-out-but-next-page-independently-observed" : "simctl-completed",
    ...(error ? { commandError: String(error.message ?? error) } : {}) };
}

export function validateSceneNavigationOutcome({ error, events, baseUrl }) {
  allowObservedSimctlTimeout(error);
  const scene = validateNativeSceneTrace(events, baseUrl);
  return { scene, status: error ? "simctl-timed-out-but-scene-independently-observed" : "simctl-completed",
    ...(error ? { commandError: String(error.message ?? error) } : {}) };
}

export function validateSpoilerNavigationOutcome({ error, events, baseUrl, baseline, afterScene }) {
  allowObservedSimctlTimeout(error);
  const spoiler = validateNativeSpoilerTrace(events, baseUrl, { ...baseline, afterScene });
  return { spoiler, status: error ? "simctl-timed-out-but-spoiler-independently-observed" : "simctl-completed",
    ...(error ? { commandError: String(error.message ?? error) } : {}) };
}

async function articleSectionBaseline(url) {
  return parseArticleSectionIds(await nativeBaselineHtml(url));
}

async function runXcodebuild(args, logFile, deadlineMs = 660000, testEnvironment = {}) {
  const output = createWriteStream(logFile, { flags: "wx" });
  const child = spawn("xcodebuild", args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...testEnvironment } });
  let tail = "", timedOut = false;
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => {
    output.write(chunk); process.stdout.write(chunk); tail = (tail + chunk.toString()).slice(-16000);
  });
  const timer = setTimeout(() => { timedOut = true; child.kill("SIGTERM"); }, deadlineMs);
  const killer = setTimeout(() => { if (timedOut) child.kill("SIGKILL"); }, deadlineMs + 5000);
  try {
    const result = await new Promise((resolveRun, reject) => {
      child.once("error", reject);
      child.once("close", (code, signal) => resolveRun({ code, signal, timedOut, tail }));
    });
    return result;
  } finally {
    clearTimeout(timer); clearTimeout(killer);
    await new Promise((resolveStream, reject) => output.end(error => error ? reject(error) : resolveStream()));
  }
}

// Runs AFTER the isolated SafariDriver session is closed. XCTest drives the
// normal MobileSafari window with native simulator gestures. A passive script,
// inserted by a loopback-only test proxy, observes the page; the app's code and
// styles are not modified. Both independent results must pass.
export async function runNativeGestureXCTest({ device, directory, report, evidence }) {
  assert.match(device.udid, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  mkdirSync(directory, { recursive: true });
  const root = resolve(directory), bundle = join(root, "native-gesture.xcresult"), attachments = join(root, "attachments");
  assert.ok(!existsSync(bundle) && !existsSync(attachments), "Native XCTest result paths must be fresh");
  const derivedData = mkdtempSync(join(tmpdir(), "dmr-ios-xctest-"));
  let proxy, sceneNavigation, sceneNavigationError, sceneTriggerPageId, spoilerNavigation, spoilerNavigationError;
  const completedMenus = [], menuPromises = [], menuErrors = [];
  report.menuNavigations = [];
  try {
    // These are fresh responses from the same build, not hard-coded section
    // counts. The native FULL document and the reached NONE document must each
    // match their respective baseline exactly.
    report.phase = "fetching independent FULL and NONE HTML baselines";
    const base = `http://127.0.0.1:3213${nativeArticlePath}`;
    const [fullSectionIds, expectedSectionIds] = await Promise.all([
      articleSectionBaseline(`${base}?spoilers=full`), articleSectionBaseline(base),
    ]);
    assert.ok(fullSectionIds.length > expectedSectionIds.length &&
      expectedSectionIds.every((id, index) => id === fullSectionIds[index]) && !expectedSectionIds.includes(fullSectionIds.at(-1)),
    "NONE SSR must be a proper prefix of FULL SSR");
    report.spoilerBaseline = { fullSectionIds, expectedSectionIds, lastSectionId: fullSectionIds.at(-1) };
    report.phase = "fetching native menu route marker baselines";
    await Promise.all(Object.entries(nativeRouteMarkers).map(([route, marker]) =>
      routeMarkerBaseline("http://127.0.0.1:3213", route, marker)));
    report.routeMarkerBaselines = nativeRouteMarkers;
    proxy = await startNativeObservationProxy({ spoilerLastSectionId: fullSectionIds.at(-1),
      onBarrier: stage => nativeMenuStages.includes(stage)
        ? nativeMenuBarrierReady({ stage, events: proxy.events, baseUrl: proxy.baseUrl, completedMenus })
        : nativePageBarrierReady({ stage, events: proxy.events, baseUrl: proxy.baseUrl, completedMenus }),
      onEvent: event => {
      // Schedule each following route only after the complete preceding native
      // open/close is independently observed. Beacons may arrive out of order;
      // the validator orders them by the document's own sequence numbers.
      if (completedMenus.length < nativeMenuRoutes.length) {
        const index = completedMenus.length, route = nativeMenuRoutes[index];
        let completed;
        try {
          completed = validateNativeMenuTrace(proxy.events, proxy.baseUrl, route,
            { afterTimestamp: completedMenus.at(-1)?.closed.timestamp ?? -Infinity });
        } catch { /* An incomplete or invalid trace cannot advance the test. */ }
        if (completed) {
          completedMenus.push(completed);
          const to = nativeMenuRoutes[index + 1] ?? `${nativeArticlePath}?spoilers=full`;
          const url = `${proxy.baseUrl}${to}`;
          const navigation = { from: route, to, method: "simctl openurl after validated native menu close", scheduledAt: Date.now() };
          report.menuNavigations.push(navigation);
          // Screenshot is taken while the menu is open, before its close tap.
          // This small pause also lets XCTest finish its closed-state check.
          menuPromises.push(delay(2500).then(async () => {
            navigation.startedAt = Date.now();
            try { await exec("xcrun", ["simctl", "openurl", device.udid, url], { timeout: 60000 }); }
            finally { navigation.finishedAt = Date.now(); }
          }).catch(error => { menuErrors[index] = error; }));
        }
      }
      if (!sceneNavigation && event.kind === "rail-state" && event.rail?.expanded === "true") {
        sceneTriggerPageId = event.pageId;
        // Let XCTest retain its post-rail screenshot before opening the safe
        // scene. simctl only navigates; native input and the passive trace gate.
        sceneNavigation = delay(5000).then(async () => {
          const sceneUrl = `${proxy.baseUrl}${nativeScenePath}?spoilers=none#scene-truman-sc-day-10909`;
          report.sceneNavigation = { method: "simctl openurl after rail screenshot", url: sceneUrl };
          await exec("xcrun", ["simctl", "openurl", device.udid, sceneUrl], { timeout: 60000 });
        }).catch(error => { sceneNavigationError = error; });
      }
      if (!spoilerNavigation && event.kind === "scene-evidence-arrived") {
        // After the native evidence click and screenshot, return to a fresh FULL
        // article. XCTest must tap NONE; no helper navigates to NONE on its behalf.
        spoilerNavigation = delay(6000).then(async () => {
          const fullUrl = `${proxy.baseUrl}${nativeArticlePath}?spoilers=full`;
          report.spoilerNavigation = { method: "simctl openurl FULL after scene screenshot", url: fullUrl };
          await exec("xcrun", ["simctl", "openurl", device.udid, fullUrl], { timeout: 60000 });
        }).catch(error => { spoilerNavigationError = error; });
      }
    } });
  } catch (error) { rmSync(derivedData, { recursive: true, force: true }); throw error; }
  const url = `${proxy.baseUrl}/`;
  report.phase = "opening the home page in normal MobileSafari";
  report.probe = { kind: "passive observer inserted by loopback test proxy", url,
    note: "The observer does not perform input, scrolling or state changes." };
  let run, primaryError;
  try {
    report.initialNavigation = await openInitialNativePage({ events: proxy.events, baseUrl: proxy.baseUrl,
      open: () => exec("xcrun", ["simctl", "openurl", device.udid, url], { timeout: 60000 }) });
    report.phase = "XCUITest four native menus, swipe, scene and spoiler input";
    const project = resolve("scripts/ios-native-ui/NativeGesture.xcodeproj");
    const args = ["test", "-project", project, "-scheme", "NativeGesture",
      "-destination", `platform=iOS Simulator,id=${device.udid}`, "-parallel-testing-enabled", "NO",
      "-derivedDataPath", derivedData, "-resultBundlePath", bundle];
    // The hosted runner needed more than eight minutes to start XCTest,
    // execute its assertions and finish failure teardown on e07dd23, so eleven
    // bounded minutes were allowed. That ceiling was then hit at exactly its own
    // value three times — docs/90 and docs/92 record `SIGTERM`/`timedOut` at
    // 660000 ms, and run 48029539334 hit it again. A ceiling reached exactly
    // every time is not bounding an outlier; it is the measured requirement.
    //
    // Fifteen minutes is the largest sensible value that keeps the job's own
    // declared worst case inside its cap: the audit can take the isolated retry
    // path, so the worst case counts TWO attempts — 2 x (480 s boot + this +
    // 5 s grace) + 900 s overhead = 62 minutes.
    //
    // Corrected 2026-12-10: this comment used to cite a budget test under
    // tests/ that does not exist, and to quote a job budget of seventy-five
    // minutes. The real cap is the one declared by job `native-ios` in ci.yml:
    // timeout-minutes 50.
    // A comment that cites a test which is not there is false evidence, so the
    // arithmetic above is now checked by
    // tests/ios-job-budget-cites-real-evidence.test.mjs against the real cap in
    // ci.yml instead of a remembered one.
    //
    // The ordinary path - one boot, one test - is 38 minutes, which fits.
    //
    // The two-attempt path does not fit, and saying so is the point: 2 x
    // (480 s boot + this + 5 s grace) + 900 s overhead is 61 minutes against a
    // 50 minute cap, so a run that took the isolated retry would overrun by 11
    // minutes. That retry requires xcodebuild exit 65 with timedOut:false and
    // exactly one specific assertion (ios-cancellation-retry.mjs); every failure
    // observed on this branch was timedOut:true with SIGTERM or SIGKILL, so it
    // has never fired. If those criteria ever widen, the job dies with no
    // evidence - which is why this is written down rather than left implicit.
    //
    // The hard limit for `xcodebuild` alone is 21.9 min, which would leave no
    // room for the publish steps that run even when the audit fails.
    //
    // This retries no input, asserts nothing less, and still fails closed at the
    // ceiling. It is a measurement replacing a guess: a nil-touching timeout
    // handler cannot tell a hung test from a slow one, and the printed tail now
    // can.
    const timeoutMs = 15 * 60 * 1000;
    report.xcodebuild = { args, timeoutMs };
    // Xcode strips TEST_RUNNER_ before exposing this loopback-only URL to the
    // XCTest process; it is not passed to the site or printed into the receipt.
    run = await runXcodebuild(args, join(root, "xcodebuild.log"), timeoutMs,
      { TEST_RUNNER_DMR_BARRIER_URL: proxy.barrierUrl });
    report.xcodebuild = { ...report.xcodebuild, ...run };
    // Allow in-flight same-origin beacon requests to reach the loopback proxy.
    await delay(1000);
    if (run.timedOut || run.code !== 0) {
      // The tail was captured for exactly this moment and then only stored in
      // summary.json — an artifact in blob storage that is not always reachable.
      // It is bounded at 16 KB and it is what distinguishes "the deadline went
      // to compiling" from "the test itself hung", so print it before asserting.
      console.error(`::group::xcodebuild tail (${run.timedOut ? `timed out at ${timeoutMs} ms` : `exit ${run.code}`})`);
      console.error(run.tail || "(no xcodebuild output captured)");
      console.error("::endgroup::");
      // A step log is not readable from where this failure is triaged: the
      // job log endpoint redirects to blob storage and returns no body here,
      // and `gh run view --log` prints nothing. Measured on run 48552518365:
      // the annotation carried "XCUITest failed or timed out: {...}" and none
      // of the tail above, although it had been printed. An annotation is the
      // one channel that survives, so the reason for the timeout goes there
      // too - escaped through workflowError so newlines cannot split it.
      console.error(workflowError(`xcodebuild ${run.timedOut ? `timed out at ${timeoutMs} ms` : `exit ${run.code}`}; tail: ${redactBarrierToken(run.tail || "(no xcodebuild output captured)").slice(-1500)}`, "iOS Safari simulator"));
    }
    assert.equal(run.code, 0,
      `XCUITest failed or timed out: ${JSON.stringify({ code: run.code, signal: run.signal, timedOut: run.timedOut, timeoutMs })}`);
    assert.equal(menuPromises.length, nativeMenuRoutes.length, "All four native menu traces must trigger their next route");
    assert.ok(sceneNavigation && sceneTriggerPageId, "The observed rail opening must trigger the separate scene navigation");
    assert.ok(spoilerNavigation, "The observed scene evidence must trigger the separate FULL article navigation");
    await Promise.all(menuPromises); await sceneNavigation; await spoilerNavigation;
    const summaryText = await exec("xcrun", ["xcresulttool", "get", "test-results", "summary", "--path", bundle], { timeout: 60000, maxBuffer: 4 * 1024 * 1024 });
    report.xctestSummary = JSON.parse(summaryText.stdout);
    validateXCTestSummary(report.xctestSummary, device.udid);
    assert.deepEqual(proxy.errors, [], "Unexpected observer transport errors must remain fatal; client-aborted requests are recorded separately and full event traces still have to validate");
    report.observedMenus = validateNativeMenuSequence(proxy.events, proxy.baseUrl);
    // Select the new FULL document whose rail opening triggered the scene, not
    // the earlier menu-test or later spoiler-test document.
    report.observedGesture = validateNativeGestureTrace(proxy.events, proxy.baseUrl, { pageId: sceneTriggerPageId });
    assert.ok(!report.observedMenus.some(menu => menu.pageId === report.observedGesture.pageId),
      "The scroll test must use a fresh document distinct from all menu pages");
    report.menuNavigations = report.menuNavigations.map((item, index) => {
      const next = report.observedMenus[index + 1]?.ready ?? report.observedGesture.before;
      return { ...item, ...validateMenuNavigationOutcome({ error: menuErrors[index], from: report.observedMenus[index],
        to: item.to, next, baseUrl: proxy.baseUrl }) };
    });
    const navigation = validateSceneNavigationOutcome({ error: sceneNavigationError, events: proxy.events, baseUrl: proxy.baseUrl });
    report.observedScene = navigation.scene;
    report.sceneNavigation = { ...report.sceneNavigation, status: navigation.status,
      ...(navigation.commandError ? { commandError: navigation.commandError } : {}) };
    const spoilerNavigationResult = validateSpoilerNavigationOutcome({ error: spoilerNavigationError, events: proxy.events,
      baseUrl: proxy.baseUrl, baseline: report.spoilerBaseline, afterScene: report.observedScene.arrived });
    report.observedSpoiler = spoilerNavigationResult.spoiler;
    report.spoilerNavigation = { ...report.spoilerNavigation, status: spoilerNavigationResult.status,
      ...(spoilerNavigationResult.commandError ? { commandError: spoilerNavigationResult.commandError } : {}) };
    for (const menu of report.observedMenus) evidence.actions.push({ route: menu.route,
      label: "XCUITest native menu open and close; ordered trusted touches and passive state observation", ...menu });
    evidence.actions.push({ route: `${nativeArticlePath}?spoilers=full`,
      label: "XCUITest native scroll and post-scroll rail input; passive DOM observation", ...report.observedGesture });
    evidence.actions.push({ route: `${nativeScenePath}?spoilers=none`,
      label: "XCUITest scene support → evidence; passive DOM observation", ...report.observedScene });
    evidence.actions.push({ route: `${nativeArticlePath}?spoilers=full`,
      label: "XCUITest FULL → NONE: trusted touch and exact independent SSR projection", ...report.observedSpoiler });
    report.phase = "exporting the native test screenshots";
    await exec("xcrun", ["xcresulttool", "export", "attachments", "--path", bundle, "--output-path", attachments], { timeout: 60000 });
    const manifest = JSON.parse(readFileSync(join(attachments, "manifest.json"), "utf8"));
    report.screenshots = selectNativeGestureAttachments(manifest).map(({ name, file }) => {
      const bytes = readFileSync(join(attachments, file));
      assert.ok(bytes.subarray(0, 8).equals(screenshotSignature), `${name} is not a PNG`);
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const menuScreens = { "DMR-menu-home-open": nativeMenuRoutes[0], "DMR-menu-films-open": nativeMenuRoutes[1],
        "DMR-menu-article-open": nativeMenuRoutes[2], "DMR-menu-making-open": nativeMenuRoutes[3] };
      const route = menuScreens[name] ?? (name.startsWith("DMR-scene-") ? `${nativeScenePath}?spoilers=none` :
        name === "DMR-spoiler-after-input" ? `${nativeArticlePath} (post-input screenshot; URL verified separately)` : `${nativeArticlePath}?spoilers=full`);
      evidence.screenshots.push({ route: `${route} — ${name}`, data: bytes.toString("base64") });
      return { name, file, sha256, bytes: bytes.length };
    });
    report.phase = "native XCUITest and observer verified";
  } catch (error) {
    primaryError = error;
    report.failures.push(inspect(error, { depth: 8, maxStringLength: 16000 }));
    throw error;
  } finally {
    // Do not leave scheduled simctl commands running after a failure.
    await Promise.allSettled([...menuPromises, ...(sceneNavigation ? [sceneNavigation] : []), ...(spoilerNavigation ? [spoilerNavigation] : [])]);
    report.menuNavigations = report.menuNavigations.map((navigation, index) => ({ ...navigation,
      command: simctlCommandOutcome(menuErrors[index]) }));
    if (report.sceneNavigation) report.sceneNavigation.command = simctlCommandOutcome(sceneNavigationError);
    if (report.spoilerNavigation) report.spoilerNavigation.command = simctlCommandOutcome(spoilerNavigationError);
    report.events = proxy.events; report.observerErrors = proxy.errors; report.observerCancellations = proxy.cancellations;
    if (primaryError && existsSync(bundle)) {
      // Preserve a narrow OS-log excerpt for a cancelled native touch. This is
      // diagnostic only: it cannot retry input or clear the original failure.
      try { report.systemTouchDiagnostics = await collectTouchDiagnostics({ bundle, udid: device.udid, events: proxy.events }); }
      catch (error) { report.systemTouchDiagnostics = { status: "unavailable", error: error.message }; }
    }
    if (primaryError && existsSync(bundle) && !report.xctestSummary) {
      try {
        const result = await exec("xcrun", ["xcresulttool", "get", "test-results", "summary", "--path", bundle], { timeout: 60000, maxBuffer: 4 * 1024 * 1024 });
        report.xctestSummary = JSON.parse(result.stdout);
      } catch (error) { report.summaryDiagnostic = error.message; }
    }
    // The summary holds the failing assertion's own words, and on the failure
    // path it was collected only into summary.json - an artifact in blob
    // storage that is not always reachable from where the failure is read.
    // Measured on run 48526216871: the annotation said only
    //   XCUITest failed or timed out: {"code":65,...,"timedOut":false}
    // which names no assertion at all. Print it before the process exits, the
    // same way the xcodebuild tail is printed before its assert.
    if (primaryError && report.xctestSummary) {
      const failures = report.xctestSummary.testFailures ?? [];
      console.error("::group::XCTest failing assertions");
      for (const failure of failures) {
        console.error(`${failure.testName ?? "(unnamed test)"}: ${failure.failureText ?? "(no failure text)"}`);
      }
      if (!failures.length) console.error("(summary reported no testFailures)");
      const tally = `result: ${report.xctestSummary.result ?? "(none)"}, ` +
        `total ${report.xctestSummary.totalTestCount ?? "?"}, failed ${report.xctestSummary.failedTests ?? "?"}`;
      console.error(tally);
      console.error("::endgroup::");
      // Same reason as the tail above: the annotation is the channel that is
      // actually readable after the run, so the assertion's own words belong in
      // it rather than only in a log nobody can fetch.
      const named = failures.length
        ? failures.map(f => `${f.testName ?? "(unnamed test)"}: ${f.failureText ?? "(no failure text)"}`).join(" | ")
        : "(summary reported no testFailures)";
      console.error(workflowError(`XCTest assertions: ${redactBarrierToken(named).slice(-1500)}; ${redactBarrierToken(tally)}`, "iOS Safari simulator"));
    }
    if (primaryError && existsSync(bundle) && !existsSync(attachments)) {
      try { await exec("xcrun", ["xcresulttool", "export", "attachments", "--path", bundle, "--output-path", attachments], { timeout: 60000 }); }
      catch (error) { report.attachmentDiagnostic = error.message; }
    }
    try { await proxy.close(); }
    catch (error) {
      report.failures.push(`Native observer shutdown: ${error.message}`);
      if (!primaryError) throw error;
    } finally { rmSync(derivedData, { recursive: true, force: true }); }
  }
}
