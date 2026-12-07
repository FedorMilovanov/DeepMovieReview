// A single disposable CI Simulator for a complete second native test. Never
// erase a user's existing device, and do not repeat an individual gesture.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { simulatorBootLog } from "./apple-toolchain.mjs";

const udidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function gracefullyQuitSimulator(run) {
  try {
    run("osascript", ["-e", 'tell application "Simulator" to quit'], { encoding: "utf8", timeout: 10000 });
  } catch {
    try { run("killall", ["Simulator"], { encoding: "utf8", timeout: 5000 }); } catch {}
  }
}

/**
 * Measure simulator state after warmup failure to distinguish simctl hang from launch failure.
 * Bounded to 15s, never throws or masks original error; null means unmeasured.
 */
export function probeWarmupState(run, udid) {
  const probe = { deviceState: null, safariRunning: null, probeError: null };
  try {
    const listing = JSON.parse(String(run("xcrun", ["simctl", "list", "devices", "-j"],
      { encoding: "utf8", timeout: 15000, maxBuffer: 16 * 1024 * 1024 })));
    const devices = listing?.devices && typeof listing.devices === "object" ? listing.devices : {};
    for (const runtimeDevices of Object.values(devices)) {
      const found = Array.isArray(runtimeDevices) ? runtimeDevices.find(entry => entry?.udid === udid) : null;
      if (found) { probe.deviceState = found.state ?? null; break; }
    }
  } catch (error) { probe.probeError = String(error?.message ?? error); }
  if (probe.deviceState === "Booted") {
    try {
      const processes = String(run("xcrun", ["simctl", "spawn", udid, "launchctl", "list"],
        { encoding: "utf8", timeout: 15000, maxBuffer: 1024 * 1024 }));
      probe.safariRunning = /com\.apple\.mobilesafari/.test(processes);
    } catch (error) { probe.probeError ??= String(error?.message ?? error); }
  }
  return probe;
}

export async function withFreshGestureSimulator({ original, simulatorApp, ci, diagnostic }, action, { run = execFileSync } = {}) {
  assert.equal(ci, true, "A fresh retry Simulator may only be created on the disposable CI host");
  assert.equal(original?.physicalDevice, false);
  assert.match(original.udid, udidPattern);
  assert.match(original.deviceTypeIdentifier, /^com\.apple\.CoreSimulator\.SimDeviceType\.iPhone-[A-Za-z0-9-]+$/);
  assert.match(original.runtime, /^com\.apple\.CoreSimulator\.SimRuntime\.iOS-\d+(?:-\d+)*$/);
  assert.match(simulatorApp, /^\/Applications\/.+\/Simulator\.app$/);
  assert.equal(typeof action, "function");
  assert.equal(typeof diagnostic, "function");
  // Stop the first device only after its automation preference has been restored
  // by the caller, so the two Simulators cannot compete for CPU/display input.
  gracefullyQuitSimulator(run);
  try {
    run("xcrun", ["simctl", "shutdown", original.udid], { encoding: "utf8", timeout: 120000 });
  } catch (error) {
    const detail = `${error?.stdout ?? ""}${error?.stderr ?? ""}${error?.message ?? ""}`;
    if (!/current state:\s*Shutdown/i.test(detail)) throw error;
  }
  diagnostic({ phase: "original-shutdown", originalUdid: original.udid });
  let udid, primaryError, result;
  try {
    const created = String(run("xcrun", ["simctl", "create", "DMR isolated native retry", original.deviceTypeIdentifier, original.runtime],
      { encoding: "utf8", timeout: 120000 })).trim();
    assert.match(created, udidPattern, "simctl did not return a new device UDID");
    assert.notEqual(created.toLowerCase(), original.udid.toLowerCase(), "Retry must use a distinct Simulator");
    udid = created;
    const device = { udid, name: "DMR isolated native retry", deviceTypeIdentifier: original.deviceTypeIdentifier,
      runtime: original.runtime, state: "Booting", isAvailable: true, physicalDevice: false };
    diagnostic({ phase: "created", device });
    run("open", ["-a", simulatorApp, "--args", "-CurrentDeviceUDID", udid], { encoding: "utf8", timeout: 30000 });
    let bootNote = "";
    try { run("xcrun", ["simctl", "boot", udid], { encoding: "utf8", timeout: 120000, maxBuffer: 1024 * 1024 }); }
    catch (error) {
      const detail = `${error.stdout ?? ""}${error.stderr ?? ""}${error.message ?? ""}`;
      if (!/current state: Boot(ed|ing)/.test(detail)) throw error;
      bootNote = `simctl reported the idempotent boot state: ${detail.trim().split("\n").at(-1)}`;
    }
    const started = performance.now();
    let output = "", errorOutput = "";
    try { output = run("xcrun", ["simctl", "bootstatus", udid], { encoding: "utf8", timeout: 480000, maxBuffer: 16 * 1024 * 1024 }); }
    catch (error) { output = error.stdout ?? ""; errorOutput = error.stderr ?? ""; throw error; }
    finally { diagnostic({ phase: "bootstatus", elapsedMs: Math.round(performance.now() - started), timeoutMs: 480000,
      bootLog: simulatorBootLog(bootNote, output, errorOutput) }); }
    device.state = "Booted";
    // Boot completion can precede MobileSafari's first launch on a disposable
    // Simulator. Warm the genuine system app before handing input to XCTest.
    // If actual launch fails, the strict native scenario never reports success.
    const warmStarted = performance.now();
    let safariLaunch, warmError;
    try {
      safariLaunch = String(run("xcrun", ["simctl", "launch", udid, "com.apple.mobilesafari"],
        { encoding: "utf8", timeout: 120000 })).trim();
    } catch (error) { warmError = error; }
    const warmElapsedMs = Math.round(performance.now() - warmStarted);
    const warmProbe = warmError ? probeWarmupState(run, udid) : null;
    diagnostic({ phase: "native-safari-warmup", elapsedMs: warmElapsedMs,
      timeoutMs: 120000, app: "com.apple.mobilesafari",
      ...(warmError ? { error: String(warmError.message ?? warmError), ...warmProbe } : {}) });
    if (warmError) throw new Error(
      `native-safari-warmup: simctl launch com.apple.mobilesafari failed after ${warmElapsedMs}ms ` +
      `(timeout 120000ms): ${warmError.message ?? warmError}`, { cause: warmError });
    diagnostic({ phase: "running", device, safariLaunch });
    result = await action(device);
  } catch (error) { primaryError = error; }
  let cleanupError;
  if (udid) {
    gracefullyQuitSimulator(run);
    try { run("xcrun", ["simctl", "shutdown", udid], { encoding: "utf8", timeout: 120000 }); }
    catch (error) { diagnostic({ phase: "retry-shutdown-error", error: String(error.message ?? error) }); }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        run("xcrun", ["simctl", "delete", udid], { encoding: "utf8", timeout: 120000 });
        diagnostic({ phase: "deleted", udid });
        cleanupError = undefined;
        break;
      } catch (error) { cleanupError = error; }
    }
  }
  if (primaryError && cleanupError) throw new AggregateError([primaryError, cleanupError], "Fresh Simulator test and cleanup both failed");
  if (primaryError) throw primaryError;
  if (cleanupError) throw cleanupError;
  return result;
}
