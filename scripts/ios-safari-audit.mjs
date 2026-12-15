// Safari inside Apple's iOS Simulator; never claim physical iPhone or iOS VoiceOver.
import assert from "node:assert/strict";
import { inspect } from "node:util";
import { arch, release } from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { newestStableXcode, runtimeMatchesSdk, nativeSimulatorProcessLines, simulatorBootLog } from "./lib/apple-toolchain.mjs";
import { simulatorAutomation } from "./lib/simulator-automation.mjs";
import { nativeSafari, waitForStableNativeTarget } from "./lib/native-safari.mjs";
import { runNativeGestureXCTest, shouldRunGestureAfterDriverFailure } from "./lib/ios-xctest-gesture.mjs";
import { retryableSimulatorCancellation } from "./lib/ios-cancellation-retry.mjs";
import { listDevicesWithRetry, SIMCTL_LIST_TIMEOUT_MS } from "./lib/simctl-devices.mjs";
import { withFreshGestureSimulator } from "./lib/ios-fresh-simulator.mjs";
import { parseArticleSectionIds } from "./lib/ios-spoiler-observation.mjs";
import { workflowError } from "./lib/audit-report.mjs";
import { captureSimulatorScreenshot } from "./lib/simulator-screenshot.mjs";
const directory = "at-report/ios-safari", gestureDirectory = "at-report/ios-gesture";
mkdirSync(directory, { recursive: true });
mkdirSync(gestureDirectory, { recursive: true });
const report = { revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", timeout: 10000 }).trim(), results: [], failures: [] };
// Measured on run 48794858010: the step took 1692 s while `xcodebuild test` was
// capped at 900 s, so 792 s were spent outside the test - and nothing recorded
// where. The report carried a `phase` string (the last phase reached) but never
// how long any phase took, so the largest single block of the job was invisible.
// markPhase records both, and a failure now names the phase that consumed the
// time along with every phase before it.
const phaseTimings = [];
let phaseName = "start";
let phaseStarted = performance.now();
function markPhase(name) {
  const now = performance.now();
  phaseTimings.push({ phase: phaseName, elapsedMs: Math.round(now - phaseStarted) });
  phaseName = name;
  phaseStarted = now;
  report.phase = name;
  report.phaseTimings = phaseTimings;
  return name;
}
function phaseSummary() {
  const all = [...phaseTimings, { phase: phaseName, elapsedMs: Math.round(performance.now() - phaseStarted) }];
  const total = all.reduce((sum, entry) => sum + entry.elapsedMs, 0);
  const longest = all.reduce((a, b) => (b.elapsedMs > a.elapsedMs ? b : a), all[0]);
  return `${all.map(entry => `${entry.phase} ${Math.round(entry.elapsedMs / 1000)}s`).join(" -> ")} (total ${Math.round(total / 1000)}s, longest: ${longest.phase} at ${Math.round(longest.elapsedMs / 1000)}s)`;
}
const evidence = { violations: [], incomplete: [], actions: [], screenshots: [] };
const newGestureReport = () => ({ revision: report.revision, phase: "not started", failures: ["Native gesture test did not run"],
  results: [{ browser: "ios-safari-simulator", width: 0, route: "/films/the-truman-show/article?spoilers=full",
    state: "native-xctest-gesture", scope: "iPhone Simulator, not physical hardware", file: "actual-ios-gesture.json" }] });
const newGestureEvidence = () => ({ violations: [], incomplete: [], actions: [], screenshots: [] });
let gestureReport = newGestureReport(), gestureEvidence = newGestureEvidence();
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3213"], { stdio: "inherit" });
// The server must be READY before anything fetches from it.
//
// Measured on run 48256521856, job `Native iOS Safari`: `next start` was spawned
// here and the first SSR baseline was fetched minutes later, but nothing waited
// for the port. That run failed with `Native HTML baseline failed:
// http://127.0.0.1:3213/films` - a connection refused, not a native defect - and
// it was read as the known XCTest timeout because both arrive as "the job is
// red". The repo's other server-owning scripts (`run-contrast-audit.mjs`, the
// workflow's own preview step) already poll for readiness; this one did not.
//
// A refused connection here is an audit-harness failure, so it is asserted with
// a named error and the server's own output, instead of surfacing later as a
// misleading "baseline" failure from whichever fetch happens to be first.
// Readiness gate. NOTE: only the HTTP status is carried out of this function -
// never the fetch error text. That is deliberate. CodeQL flagged
// `js/http-to-file-access` here (flow: fetch -> response -> writeFileSync of
// summary.json) and the finding was correct in shape: the response's error
// message is network-derived text, and letting it reach the written report is an
// untrusted-data-to-file path even when the file is a CI artifact. The status is
// an integer this module chooses, so the report keeps the diagnostic value
// ("the port answered 503" vs "it never answered") without carrying bytes from
// the network into a written file.
async function waitForHostServer(url, { attempts = 60, delayMs = 500 } = {}) {
  let lastStatus = null, sawRefusal = false;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (server.exitCode !== null) {
      throw new Error(`The preview server exited (code ${Number(server.exitCode)}) before it served ${url}`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return Number(response.status);
      lastStatus = Number(response.status);
    } catch { sawRefusal = true; }
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  const detail = lastStatus === null ? "no HTTP response (connection refused or timed out)"
    : `last HTTP status ${lastStatus}`;
  throw new Error(`The preview server never served ${url} within ${attempts * delayMs} ms: ${detail}` +
    (sawRefusal ? "; at least one attempt was refused" : ""));
}
const systemEnv = { ...process.env };
delete systemEnv.DEVELOPER_DIR;
let safari, restoreDeveloperDirectory, automation;
const sceneRoute = "/films/the-truman-show?spoilers=none#scene-truman-sc-day-10909";
let capturedSimulatorScreenshots = 0;
// Capture the real displayed iPhone Simulator framebuffer independently of
// SafariDriver. Screenshot transport must not hold the WebDriver session in
// a state where XCTest cannot acquire the same device's accessibility service.
// An absent/corrupt native PNG is still an unconditional test FAILURE.
function captureNativeSimulatorScreenshot() {
  assert.match(report.device?.udid ?? "", /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  const file = `${directory}/native-simulator-screen-${String(++capturedSimulatorScreenshots).padStart(2, "0")}.png`;
  const capture = captureSimulatorScreenshot({ run: execFileSync, read: readFileSync, udid: report.device.udid, file, timeout: 45000 });
  report.nativeScreenshotTransport = { command: "simctl io screenshot", count: capturedSimulatorScreenshots,
    attempts: capture.attempts, recoveredFromTimeout: capture.recoveredFromTimeout };
  return capture.bytes.toString("base64");
}

async function runAndRecordNativeGesture(device = report.device, directory = gestureDirectory) {
  gestureReport.attempted = true;
  gestureReport.failures = [];
  gestureReport.device = device;
  const driverVersion = report.safariVersion ?? report.capabilities?.browserVersion ?? "not-started";
  gestureReport.results[0].version = device.udid === report.device.udid ? driverVersion : `same installed iOS runtime as SafariDriver (${driverVersion}); retry version not independently queried`;
  try {
    await runNativeGestureXCTest({ device, directory, report: gestureReport, evidence: gestureEvidence });
  } catch (error) {
    if (!gestureReport.failures.length) gestureReport.failures.push(inspect(error, { depth: 8, maxStringLength: 16000 }));
    throw error;
  }
  assert.ok(gestureReport.observedMenus?.length === 4 && gestureReport.observedGesture && gestureReport.observedScene &&
    gestureReport.observedSpoiler && gestureReport.screenshots?.length === 12,
  "All four native menus, gestures, FULL → NONE and named screenshots must pass");
  report.nativeMenus = gestureReport.observedMenus;
  for (const menu of gestureReport.observedMenus) evidence.actions.push({ route: menu.route,
    label: "XCUITest native menu open and close; full trusted-event trace and screenshots in ios-gesture evidence", observed: menu });
  report.postScrollInput = gestureReport.observedGesture;
  if (report.spoilerBaseline) {
    assert.deepEqual(gestureReport.spoilerBaseline.fullSectionIds, report.spoilerBaseline.fullSectionIds,
      "SafariDriver and the independent FULL response must agree on sections");
    assert.deepEqual(gestureReport.spoilerBaseline.expectedSectionIds, report.spoilerBaseline.expectedSectionIds,
      "Both independently fetched NONE baselines must agree");
  }
  const spoiler = gestureReport.observedSpoiler;
  report.spoilerProjection = { before: spoiler.before.sectionIds.length, after: spoiler.after.sectionIds.length,
    by: "native XCUITest touch with passive observer", url: spoiler.after.url,
    expectedSectionIds: spoiler.expectedSectionIds, observation: spoiler.after };
  evidence.actions.push({ route: "/films/the-truman-show/article?spoilers=full",
    label: "native XCUITest scroll and post-scroll rail input; full trace and screenshots in ios-gesture evidence",
    scrollY: gestureReport.observedGesture.opened.scrollY, expanded: gestureReport.observedGesture.opened.rail.expanded });
  evidence.actions.push({ route: "/films/the-truman-show/article?spoilers=full",
    label: "native XCUITest FULL → NONE; trusted touch, click and exact SSR projection in ios-gesture evidence",
    ...report.spoilerProjection });
  evidence.actions.push({ route: sceneRoute, label: "native XCUITest scene support → evidence; full trace and screenshots in ios-gesture evidence",
    observed: gestureReport.observedScene });
}
async function runNativeGestureWithOneIsolatedRetry(device = report.device, evidenceDirectory = gestureDirectory) {
  try { await runAndRecordNativeGesture(device, evidenceDirectory); return; }
  catch (firstError) {
    const trigger = retryableSimulatorCancellation(gestureReport);
    if (!trigger || process.env.GITHUB_ACTIONS !== "true") throw firstError;
    // Save the failed attempt in the verified Checks receipt and raw artifact.
    // No partial results can pass: the new Simulator must run the entire strict
    // scenario, and both failures remain visible if the second run fails.
    const firstAttempt = structuredClone(gestureReport), firstEvidence = structuredClone(gestureEvidence);
    writeFileSync(`${gestureDirectory}/first-attempt-summary.json`, JSON.stringify(firstAttempt, null, 2));
    writeFileSync(`${gestureDirectory}/first-attempt-evidence.json`, JSON.stringify(firstEvidence, null, 2));
    report.nativeGestureRetry = { trigger, outcome: "in progress", lifecycle: [] };
    gestureReport = newGestureReport();
    gestureReport.firstAttempt = firstAttempt;
    gestureReport.firstAttemptEvidence = firstEvidence;
    gestureReport.isolatedRetry = { trigger, originalFailureRemains: true };
    gestureEvidence = newGestureEvidence();
    try {
      if (automation) {
        automation.restore();
        report.restoredAutomationPreference = automation.original;
        automation = undefined;
      }
      await withFreshGestureSimulator({ original: device, simulatorApp: report.toolchain.simulatorApp, ci: true,
        diagnostic: item => {
          report.nativeGestureRetry.lifecycle.push(structuredClone(item));
          if (item.phase === "original-shutdown" && device.udid === report.device.udid) report.device.state = "Shutdown";
        } }, async device => {
        await runAndRecordNativeGesture(device, `${gestureDirectory}/isolated-retry`);
      });
      report.nativeGestureRetry.outcome = "passed full strict second run";
      gestureReport.isolatedRetry.outcome = report.nativeGestureRetry.outcome;
    } catch (retryError) {
      report.nativeGestureRetry.outcome = "failed";
      gestureReport.isolatedRetry.outcome = "failed";
      gestureReport.failures.push(`Isolated retry failed: ${retryError.stack ?? retryError}`);
      throw new AggregateError([firstError, retryError], "Both the original native attempt and the isolated retry failed");
    }
  }
}

/**
 * SafariDriver and XCTest must not compete for one Simulator's automation or
 * accessibility services. SafariDriver is already closed. Shut down its
 * device, then run the entire strict real-touch scenario on a fresh iPhone.
 * Failure to provision, observe AX or complete touches remains a hard failure.
 */
async function runNativeGestureOnIndependentSimulator() {
  if (process.env.GITHUB_ACTIONS !== "true") {
    await runNativeGestureWithOneIsolatedRetry();
    return;
  }
  if (automation) {
    automation.restore();
    report.restoredAutomationPreference = automation.original;
    automation = undefined;
  }
  report.nativeGestureIsolation = { method: "fresh iPhone after SafariDriver", lifecycle: [], status: "in progress" };
  // Without this the field was only written on success, so a report could not
  // tell "the isolated run failed" from "the audit never got here": both left
  // `status` undefined. Measured on run 48849788983, which failed inside this
  // very call and produced an AggregateError with no status to match it.
  try {
    await withFreshGestureSimulator({
      original: report.device, simulatorApp: report.toolchain.simulatorApp, ci: true,
      diagnostic: item => {
        report.nativeGestureIsolation.lifecycle.push(structuredClone(item));
        if (item.phase === "original-shutdown") report.device.state = "Shutdown";
      },
    }, async device => {
      await runNativeGestureWithOneIsolatedRetry(device, `${gestureDirectory}/independent-device`);
    });
    report.nativeGestureIsolation.status = "passed all strict native tests";
  } catch (error) {
    report.nativeGestureIsolation.status = "failed";
    report.nativeGestureIsolation.outcome = String(error?.message ?? error).split("\n")[0].slice(0, 300);
    throw error;
  }
}

function hostSimulatorProcesses() {
  try {
    return nativeSimulatorProcessLines(execFileSync("ps", ["-axo", "pid=,state=,pcpu=,comm="], { encoding: "utf8", timeout: 10000 }));
  } catch (error) { return `Host process diagnostics unavailable: ${error.message}`; }
}
try {
  report.initialDeveloperDirectory = execFileSync("xcode-select", ["-p"], { encoding: "utf8", timeout: 30000, env: systemEnv }).trim();
  // Pin a complete installed Xcode+iOS Simulator runtime only when CI
  // explicitly asks for one. Xcode 26.6/iOS 26.5 has shown a real CoreSimulator
  // Recap digitizer disappearing mid-tap (native touchstart → touchcancel);
  // this selects an independently installed stable toolchain for strict native
  // testing, not a relaxed/mocked gesture or a pass based on diagnostics.
  const installations = readdirSync("/Applications");
  const version = process.env.DMR_IOS_XCODE_VERSION;
  if (version) assert.match(version, /^\d+(?:\.\d+){1,2}$/, "Expected explicit stable Xcode version");
  const desired = version ? `Xcode_${version}.app` : newestStableXcode(installations);
  assert.ok(installations.includes(desired), `Requested installed native Xcode is missing: ${desired}`);
  const xcode = desired;
  const developerDirectory = realpathSync(`/Applications/${xcode}/Contents/Developer`);
  process.env.DEVELOPER_DIR = developerDirectory;
  // LaunchServices/XPC helpers do not necessarily inherit this Node process's
  // DEVELOPER_DIR. Align the disposable hosted runner's system selection too.
  if (process.env.GITHUB_ACTIONS === "true") {
    restoreDeveloperDirectory = report.initialDeveloperDirectory;
    execFileSync("sudo", ["-n", "xcode-select", "--switch", developerDirectory], { stdio: "inherit", timeout: 30000 });
  }
  report.systemDeveloperDirectory = execFileSync("xcode-select", ["-p"], { encoding: "utf8", timeout: 30000, env: systemEnv }).trim();
  if (process.env.GITHUB_ACTIONS === "true") assert.equal(report.systemDeveloperDirectory, developerDirectory);
  const simulatorApp = `${developerDirectory}/Applications/Simulator.app`;
  const simulatorSdk = execFileSync("xcrun", ["--sdk", "iphonesimulator", "--show-sdk-version"], { encoding: "utf8", timeout: 30000 }).trim();
  report.toolchain = { developerDirectory, simulatorApp, simulatorSdk };
  report.host = { platform: process.platform, release: release(), arch: arch(),
    xcode: execFileSync("xcodebuild", ["-version"], { encoding: "utf8", timeout: 30000 }).trim() };
  const deviceDiscoveryStarted = performance.now();
  // A single ETIMEDOUT here is the CoreSimulator daemon cold-starting, not a
  // broken host: run 48520480164 died on exactly this call. It is a read-only
  // command, so it gets one retry and the recovery is recorded.
  // The timing must survive a failure. It used to be assigned from `discovery`
  // after the call returned, so the run that most needs it - both attempts
  // timing out - recorded nothing. Measured on run 48643009482: the report had
  // no deviceDiscoveryTiming at all, only the bare ETIMEDOUT annotation.
  let discovery;
  try {
    discovery = listDevicesWithRetry({ run: execFileSync });
  } catch (error) {
    report.deviceDiscoveryTiming = { timeoutMs: SIMCTL_LIST_TIMEOUT_MS, elapsedMs: Math.round(performance.now() - deviceDiscoveryStarted),
      failed: true, ...(error.deviceDiscovery ?? {}) };
    throw error;
  }
  const devices = discovery.devices;
  report.deviceDiscoveryTiming = { timeoutMs: SIMCTL_LIST_TIMEOUT_MS, elapsedMs: Math.round(performance.now() - deviceDiscoveryStarted),
    failed: false, attempts: discovery.attempts, recoveredFromTimeout: discovery.recoveredFromTimeout,
    attemptTimings: discovery.attemptTimings };
  report.availableRuntimes = Object.keys(devices.devices);
  // The list is oldest-first on hosted images; prefer the newest installed iOS
  // runtime rather than silently pairing Safari26 with the first iOS18 device.
  // A pinned Xcode must not silently select a newer Simulator runtime from a
  // different installed Xcode. In particular, Xcode 26.4 uses iOS 26.4, not
  // the 26.5 runtime whose Recap HID input failed the native touch contract.
  const pinnedMinor = version ? Number(simulatorSdk.split(".")[1] ?? 0) : null;
  const candidates = Object.entries(devices.devices)
    .filter(([runtime]) => {
      if (!runtimeMatchesSdk(runtime, simulatorSdk)) return false;
      if (pinnedMinor === null) return true;
      const found = /\.iOS-(\d+)-(\d+)/.exec(runtime);
      const sdkMajor = Number(simulatorSdk.split(".")[0]);
      return Boolean(found && Number(found[1]) === sdkMajor && Number(found[2]) <= pinnedMinor);
    })
    .sort(([a], [b]) => b.localeCompare(a, undefined, { numeric: true })).flatMap(([runtime, devices]) => devices.map(device => ({ ...device, runtime })));
  const device = candidates.find(device => device.name.startsWith("iPhone") && device.isAvailable);
  assert.ok(device, "No installed iPhone Simulator runtime");
  report.device = { ...device, physicalDevice: false };
  // Start the host driver before CoreSimulator's expensive first boot. Only the
  // iOS session needs the booted device; keep driver startup and boot separate.
  safari = await nativeSafari({ platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": device.udid }, {
    beforeSession: async () => {
      markPhase("booting iPhone Simulator after host driver readiness");
      // Bring up the device frontend while SpringBoard is booting, not after
      // waiting for a headless cold boot that may never finish on hosted Intel.
      execFileSync("open", ["-a", simulatorApp, "--args", "-CurrentDeviceUDID", device.udid], { stdio: "inherit", timeout: 30000 });
      // `bootstatus -b` also *boots* the device, and the frontend opened above is
      // already booting it: the boot attempt then exits non-zero with «Unable to
      // boot device in current state: Booted» (measured on 988fce5). A separate
      // `boot` raced the same way on two earlier heads. So: attempt the boot, but
      // treat exactly that idempotent outcome as the state we want, then wait for
      // boot completion with plain `bootstatus`, which never boots anything.
      let bootNote = "";
      try {
        execFileSync("xcrun", ["simctl", "boot", device.udid], { encoding: "utf8", timeout: 120000, maxBuffer: 1024 * 1024 });
      } catch (error) {
        const detail = `${error.stdout ?? ""}${error.stderr ?? ""}${error.message ?? ""}`;
        if (!/current state: Boot(ed|ing)/.test(detail)) throw error;
        bootNote = `simctl boot reported the idempotent state, not a failure: ${detail.trim().split("\n").slice(-1)[0]}`;
      }
      // On 15aa416 eight-minute bootstatus timed out; its early log showed
      // cold iOS migration. Generic error inspection kept the beginning, not the
      // final state. Retain the bounded tail and actual duration even on failure.
      const bootStarted = performance.now();
      report.bootTiming = { timeoutMs: 480000 };
      try {
        const output = execFileSync("xcrun", ["simctl", "bootstatus", device.udid], {
          encoding: "utf8", timeout: report.bootTiming.timeoutMs, maxBuffer: 16 * 1024 * 1024,
        });
        report.bootLog = simulatorBootLog(bootNote, output, "");
      } catch (error) {
        report.bootLog = simulatorBootLog(bootNote, error.stdout, error.stderr);
        throw error;
      } finally {
        report.bootTiming.elapsedMs = Math.round(performance.now() - bootStarted);
      }
      console.log(report.bootLog);
      report.device.state = "Booted";
      report.hostSimulatorProcesses = hostSimulatorProcesses();
      markPhase("enabling Simulator Safari Remote Automation");
      automation = simulatorAutomation(device.udid, { ci: process.env.GITHUB_ACTIONS === "true" });
      report.automationPreference = { original: automation.original, enabled: automation.enabled };
      // This is Safari's actual iOS Settings switch, not a layout/AT simulation.
      // Warm the real app before the driver's internal 30s RWI deadline; never
      // terminate/relaunch it or replay a failed browser scenario.
      markPhase("launching real Simulator Safari before RWI discovery");
      // Cold app launch is host setup, not the product's interaction deadline.
      // A measured 60s timeout left the real device on SpringBoard (97bf64f).
      // Allow one bounded 120s launch, record its actual cost, never replay it.
      const launchStarted = performance.now();
      report.safariLaunchTiming = { timeoutMs: 120000 };
      try {
        report.safariLaunch = execFileSync("xcrun", ["simctl", "launch", device.udid, "com.apple.mobilesafari"], {
          encoding: "utf8", timeout: report.safariLaunchTiming.timeoutMs,
        }).trim();
      } finally {
        report.safariLaunchTiming.elapsedMs = Math.round(performance.now() - launchStarted);
      }
      markPhase("creating native iOS Safari session");
    },
    // A simulator Safari that never exposed RWI is restarted for a second
    // session attempt. This repairs host setup only; no product step is redone.
    retrySetup: async () => {
      report.sessionRetry = (report.sessionRetry ?? 0) + 1;
      try { execFileSync("xcrun", ["simctl", "terminate", device.udid, "com.apple.mobilesafari"], { timeout: 30000 }); }
      catch (error) { report.safariTerminate = error.message; }
      await new Promise(resolve => setTimeout(resolve, 3000));
    },
  });
  report.capabilities = safari.capabilities;
  assert.equal(safari.capabilities.platformName, "iOS");
  assert.equal(safari.capabilities["safari:useSimulator"], true);
  assert.equal(safari.capabilities["safari:deviceUDID"], device.udid);
  // SafariDriver measures the installed Safari layout but sends NO pointer or
  // touch actions. All four menu interactions remain mandatory in normal
  // MobileSafari/XCTest, with a stricter passive trusted-event/state oracle.
  // Prove the server is serving before any baseline is fetched from it.
  markPhase("waiting for the preview server to serve before the first fetch");
  await waitForHostServer("http://127.0.0.1:3213/films");
  for (const route of ["/", "/films", "/films/the-truman-show/article?spoilers=full", "/films/the-truman-show/making"]) {
    markPhase(`native iOS route ${route}`);
    await safari.goto(`http://127.0.0.1:3213${route}`);
    const box = await waitForStableNativeTarget(deadline => safari.execute(`const el=document.querySelector('.menuButton');
      const nav=document.getElementById('site-menu'), r=el?.getBoundingClientRect();
      const hit=r&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      const conditions={documentComplete:document.readyState==='complete',fontsLoaded:document.fonts.status==='loaded',
        elementPresent:!!el,visibleRect:!!r&&r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
        hitContained:!!hit&&!!el&&el.contains(hit)};
      return {ready:Object.values(conditions).every(Boolean),conditions,
        width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,lang:document.documentElement.lang,
        h1:document.querySelectorAll('main h1').length,expanded:el?.getAttribute('aria-expanded'),inert:nav?.inert,
        visible:nav?getComputedStyle(nav).display!=='none':null,
        menuRect:r?{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}:null};`, deadline));
    assert.ok(box.width > 0 && box.width < 500 && box.height > 0 && box.scroll <= box.width + 1,
      `${route}: native iOS reflow ${JSON.stringify(box)}`);
    assert.equal(box.lang, "ru"); assert.equal(box.h1, 1);
    assert.ok(box.expanded === "false" && box.inert === true && box.visible === false,
      `${route}: hydrated navigation must start closed and inert`);
    evidence.screenshots.push({ route, data: captureNativeSimulatorScreenshot() });
    evidence.actions.push({ route, label: "native iOS Safari layout and menu hit-test (no input)", box });
    if (route.includes("/article?")) {
      const sectionIds = await safari.execute("return Array.from(document.querySelectorAll('.articleSection'), section => section.id)");
      const count = sectionIds.length;
      const lastSectionId = sectionIds.at(-1);
      assert.ok(count > 1 && sectionIds.every(Boolean) && new Set(sectionIds).size === count,
        "Actual native full article sections must have unique IDs before the spoiler input");
      // Establish the expected NONE projection from a separate SSR response from
      // this very build. This adapts to new spoiler-safe sections without making
      // a partially updated page pass just because its total count decreased.
      const expectedUrl = `http://127.0.0.1:3213${route.split("?")[0]}`;
      const baselineResponse = await fetch(expectedUrl, { signal: AbortSignal.timeout(30000) });
      assert.equal(baselineResponse.status, 200, "NONE baseline must be a real article response");
      assert.match(baselineResponse.headers.get("content-type") ?? "", /text\/html/i);
      const expectedSectionIds = parseArticleSectionIds(await baselineResponse.text());
      assert.ok(expectedSectionIds.length < count && expectedSectionIds.every((id, index) => sectionIds[index] === id) &&
        !expectedSectionIds.includes(lastSectionId), "NONE baseline must be a proper prefix of the full article");
      report.spoilerBaseline = { fullSectionIds: sectionIds, expectedSectionIds, lastSectionId };
      // SafariDriver's W3C touch input repeatedly ended with cancellation or
      // an incomplete touch on this control (3a12 and 2a6d). Keep the native
      // FULL geometry and separate baseline here, but exercise FULL → NONE in
      // normal MobileSafari with XCUITest below. That test requires a trusted
      // completed touch, click, new document and exact independent projection;
      // neither a driver command nor a screenshot can stand in for the result.
      report.spoilerTarget = await safari.execute(`const el = document.querySelector('.spoilerOption');
        const rect = el.getBoundingClientRect(), hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return { rect: rect.toJSON(), scrollY, innerWidth, innerHeight, hitContained: !!hit && el.contains(hit) };`);
      evidence.actions.push({ route, label: "native FULL spoiler target before independent XCUITest", ...report.spoilerTarget });
      evidence.screenshots.push({ route: `${route} — FULL spoiler target before XCUITest`, data: captureNativeSimulatorScreenshot() });

    }
  }
  // A fresh native Safari navigation lands on the same safe scene the homepage
  // links to. Inspect its settled geometry here. Input on this deep-scrolled
  // page is exercised independently by normal MobileSafari/XCUITest below:
  // SafariDriver on dff4efc delivered zero events for three W3C attempts.
  markPhase("native iOS scene support and evidence");
  await safari.goto(`http://127.0.0.1:3213${sceneRoute}`);
  const supportSelector = "#scene-truman-sc-day-10909 .filmSceneSupports summary";
  const supportGeometry = await waitForStableNativeTarget(deadline => safari.execute(`const el = document.querySelector(${JSON.stringify(supportSelector)}), wrap = el?.closest('.filmSceneTableWrap');
    const r = el?.getBoundingClientRect(), w = wrap?.getBoundingClientRect();
    const hit = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const conditions = { documentComplete: document.readyState === 'complete', fontsLoaded: document.fonts.status === 'loaded',
      elementPresent: !!el && !!wrap, visibleRect: !!r && r.top >= 60 && r.bottom <= innerHeight,
      hitContained: !!hit && !!el && el.contains(hit) };
    return { ready: Object.values(conditions).every(Boolean), conditions,
      rect: r?.toJSON() ?? null, wrap: w?.toJSON() ?? null, scrollLeft: wrap?.scrollLeft ?? null, innerWidth, innerHeight,
      hitContained: conditions.hitContained };`, deadline));
  assert.ok(supportGeometry.rect.left >= supportGeometry.wrap.left && supportGeometry.rect.right <= supportGeometry.wrap.right + 1 &&
    supportGeometry.rect.top >= 60 && supportGeometry.rect.bottom <= supportGeometry.innerHeight && supportGeometry.hitContained && supportGeometry.scrollLeft === 0,
    `Mobile scene support must be visible and hittable without horizontal scrolling: ${JSON.stringify(supportGeometry)}`);
  evidence.actions.push({ route: sceneRoute, label: "native scene support geometry before independent XCUITest", supportGeometry });
  evidence.screenshots.push({ route: `${sceneRoute} — support before input`, data: captureNativeSimulatorScreenshot() });

  // Close the isolated SafariDriver automation window before XCUITest drives
  // normal MobileSafari. Both the earlier projection checks and this separate
  // native touch + scroll + post-scroll input remain required for the job.
  markPhase("closing SafariDriver before independent native gesture test");
  report.safariVersion = safari.version;
  // close() no longer throws (see native-safari.mjs): a driver that could not be
  // asked to leave is a diagnostic, not a verdict, and it must not discard the
  // XCUITest half of this job. Keep the fact in the report so it is not lost.
  const sessionCloseDiagnostic = await safari.close();
  if (sessionCloseDiagnostic) report.sessionCloseDiagnostic = sessionCloseDiagnostic;
  safari = undefined;
  markPhase("XCUITest native menus, scroll, scene and spoiler input on independent iPhone");
  await runNativeGestureOnIndependentSimulator();
} catch (error) {
  // Say where the time went. Run 48794858010 spent 1692 s in this step with a
  // 900 s test ceiling, so 792 s were consumed outside the test and no record
  // said by what. The summary names every phase, its duration, and the longest,
  // in the same message that reports the failure.
  report.phaseTimings = [...phaseTimings, { phase: phaseName, elapsedMs: Math.round(performance.now() - phaseStarted) }];
  console.error(workflowError(`iOS phase timings: ${phaseSummary()}`, "iOS Safari simulator"));
  // These are bounded, boolean/timing-only samples from the failed passive
  // readiness wait; they do not turn the earlier failure into a passing scan.
  if (error?.nativeTargetDiagnostics) {
    report.failedNativeTargetReadiness = error.nativeTargetDiagnostics;
    // Stored in summary.json is not the same as readable. Run 48541813986's
    // annotation was the bare driver text, because these samples existed only
    // inside the artifact. Print them where the failure is read.
    const { elapsedMs, timeoutMs, observations, stage, recent = [] } = error.nativeTargetDiagnostics;
    const last = recent.at(-1);
    console.error("::group::Native target readiness");
    console.error(`stage: ${stage ?? "settle"}, elapsed ${elapsedMs ?? "?"} ms of ${timeoutMs ?? "?"} ms, ` +
      `${observations ?? 0} observation(s)`);
    if (last) console.error(`last: ready=${last.ready}, stable=${last.stableMatches}, ` +
      `conditions=${JSON.stringify(last.conditions ?? {})}, read ${last.readMs ?? "?"} ms`);
    else console.error("last: (the first read did not return)");
    console.error("::endgroup::");
  }
  // Session creation can fail before a WebDriver object exists. Preserve the
  // actual Simulator screen and bounded RWI logs instead of diagnosing a blank
  // browser or fabricating a product failure from the host's timeout alone.
  if (!safari && !report.capabilities && report.device?.state === "Booted") {
    try {
      const file = `${directory}/failed-simulator.png`;
      execFileSync("xcrun", ["simctl", "io", report.device.udid, "screenshot", file], { timeout: 15000 });
      evidence.screenshots.push({ route: "Simulator before WebDriver session; not a product scan", data: readFileSync(file).toString("base64") });
      report.simulatorAutomationLog = execFileSync("xcrun", ["simctl", "spawn", report.device.udid, "log", "show", "--last", "3m", "--style", "compact", "--predicate", 'subsystem CONTAINS "WebKit" OR process == "MobileSafari"'], {
        encoding: "utf8", timeout: 20000, maxBuffer: 4 * 1024 * 1024,
      }).slice(-16000);
    } catch (diagnosticError) { report.failedSimulatorDiagnostic = diagnosticError.message; }
  }
  if (!safari && report.capabilities && report.device?.state === "Booted") {
    // XCTest uses a normal Safari window after WebDriver has closed. Its failed
    // screen is diagnostic only; it never replaces the required event trace.
    try {
      const file = `${directory}/failed-xctest-simulator.png`;
      execFileSync("xcrun", ["simctl", "io", report.device.udid, "screenshot", file], { timeout: 15000 });
      evidence.screenshots.push({ route: "Simulator display after failed native XCTest; diagnostic only", data: readFileSync(file).toString("base64") });
    } catch (diagnosticError) { report.failedXCTestSimulatorDiagnostic = diagnosticError.message; }
  }
  if (safari) {
    // A stuck WebDriver cannot capture its own viewport. Preserve the actual
    // Simulator display independently for diagnosis, never as a passing scan.
    try {
      const file = `${directory}/failed-active-simulator.png`;
      execFileSync("xcrun", ["simctl", "io", report.device.udid, "screenshot", file], { timeout: 15000 });
      evidence.screenshots.push({ route: "Simulator display after failed SafariDriver layout; diagnostic only", data: readFileSync(file).toString("base64") });
    } catch (diagnosticError) { report.failedActiveSimulatorDiagnostic = diagnosticError.message; }
    try {
      report.failedPageState = await safari.execute("return ({url:location.href,expanded:document.querySelector('.menuButton')?.getAttribute('aria-expanded'),button:document.querySelector('.menuButton')?.getBoundingClientRect().toJSON(),width:innerWidth,scrollY})");
      evidence.screenshots.push({ route: "failed native state", data: captureNativeSimulatorScreenshot() });
    } catch (diagnosticError) { report.failedPageDiagnostic = diagnosticError.message; }
  }
  try { report.failedHostSimulatorProcesses = hostSimulatorProcesses(); }
  catch (diagnosticError) { report.failedHostSimulatorProcesses = diagnosticError.message; }
  report.failures.push(inspect(error, { depth: 8, maxStringLength: 16000 }));
  console.error(workflowError(`iOS Safari Simulator: ${error.stack ?? error}`));
} finally {
  report.results.push({ browser: "ios-safari-simulator", version: report.safariVersion ?? safari?.version ?? "not-started", width: 0,
    route: "/", state: "native-ios-simulator", scope: "iPhone Simulator, not physical hardware", file: "actual-ios.json" });
  await safari?.close().catch(() => {});
  // A driver failure must remain a failure. Still try the independent real
  // XCUITest once after closing that session, so a stalled SafariDriver does
  // not make its separate native gesture evidence disappear entirely.
  if (shouldRunGestureAfterDriverFailure(report, gestureReport)) {
    report.independentGestureAfterDriverFailure = { attempted: true, driverFailurePhase: report.phase };
    try {
      await runNativeGestureOnIndependentSimulator();
      report.independentGestureAfterDriverFailure.result = "passed";
    } catch (error) {
      report.independentGestureAfterDriverFailure.result = "failed";
      report.failures.push(`Independent native gesture after driver failure: ${inspect(error, { depth: 8, maxStringLength: 16000 })}`);
      console.error(workflowError(`Independent iOS XCUITest after driver failure: ${error.stack ?? error}`));
    }
  }
  server.kill();
  if (automation) {
    try { automation.restore(); report.restoredAutomationPreference = automation.original; }
    catch (error) { report.failures.push(`Simulator Safari preference restoration failed: ${error.message}`); }
  }
  if (restoreDeveloperDirectory) {
    try {
      execFileSync("sudo", ["-n", "xcode-select", "--switch", restoreDeveloperDirectory], { stdio: "inherit", timeout: 30000 });
      report.restoredSystemDeveloperDirectory = execFileSync("xcode-select", ["-p"], { encoding: "utf8", timeout: 30000, env: systemEnv }).trim();
      assert.equal(report.restoredSystemDeveloperDirectory, restoreDeveloperDirectory);
    } catch (error) { report.failures.push(`System Xcode restoration failed: ${error.message}`); }
  }
  writeFileSync(`${directory}/actual-ios.json`, JSON.stringify(evidence, null, 2));
  writeFileSync(`${directory}/summary.json`, JSON.stringify(report, null, 2));
  writeFileSync(`${gestureDirectory}/actual-ios-gesture.json`, JSON.stringify(gestureEvidence, null, 2));
  writeFileSync(`${gestureDirectory}/summary.json`, JSON.stringify(gestureReport, null, 2));
}
process.exitCode = report.failures.length ? 1 : 0;
