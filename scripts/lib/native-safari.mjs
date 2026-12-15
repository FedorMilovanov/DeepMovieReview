// Minimal W3C WebDriver client for Apple's installed Safari, not Playwright WebKit.
import assert from "node:assert/strict";
import { inspect } from "node:util";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { homedir } from "node:os";
import { join } from "node:path";
import { safariDriverLog, safariDriverPids, safariListenerPids, safariHttpServicePids } from "./apple-toolchain.mjs";
import { projectSafariCapabilities, safariSessionId } from "./safari-capabilities.mjs";
import { setTimeout as delay } from "node:timers/promises";

export function safariRequestTimeout(path) {
  // A hosted cold Simulator timed out one 30s execute request on 18ba586;
  // allow a bounded minute, without replaying the command or its input.
  return path === "/session" || path.endsWith("/url") ? 90000 : path === "/status" ? 1500 :
    path.endsWith("/execute/sync") ? 60000 : 30000;
}

// The timeout actually used for one request. A caller that owns an outer budget
// passes its absolute deadline, and the request may never outlive it - otherwise
// the budget can only be checked between requests, which is how a 60000 ms read
// ran inside a 45000 ms budget on run 48391913625. Floored at 1 ms so a deadline
// already in the past aborts immediately instead of becoming a no-op.
export function boundRequestTimeout(path, deadline, now = Date.now()) {
  const ceiling = safariRequestTimeout(path);
  return Number.isFinite(deadline) ? Math.max(1, Math.min(ceiling, deadline - now)) : ceiling;
}

// Observe scrolling, font and visual-viewport completion without sending input.
// A cold hosted Simulator can take seconds per SafariDriver round trip, so the
// budget must allow three observations rather than mistaking slow transport for
// unstable layout. Readiness and three identical consecutive samples are still
// mandatory; this does not replay a gesture or relax the hit-test.
// A comparable view of the target: booleans and one-pixel-rounded geometry.
// Text and arbitrary driver values are excluded, so this cannot leak page content
// into evidence, and rounding cannot hide a real layout change because any shift
// of a full pixel survives it.
export function stableGeometry(value) {
  if (Number.isFinite(value)) return Math.round(value);
  if (Array.isArray(value)) return value.map(stableGeometry);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, inner] of Object.entries(value)) out[key] = stableGeometry(inner);
    return out;
  }
  return value;
}

export async function waitForStableNativeTarget(read, { timeout = 45000, now = Date.now, pause = () => delay(100) } = {}) {
  const started = now(), deadline = started + timeout;
  const recent = [];
  let previous, stable = 0, observations = 0;
  while (now() < deadline) {
    const readStarted = now();
    // A cold driver can let its very first read outlive the whole budget, and
    // that throw used to escape the loop untouched: run 48541813986 reported
    // only `SafariDriver POST /execute/sync: The operation was aborted due to
    // timeout`, naming no route, no elapsed time and no observations - while the
    // loop had already collected them. Attach them here so a transport timeout
    // is as diagnosable as the settle failure below.

    // The read is told how much of the budget is left, so a slow driver is cut
    // at the deadline rather than after it. A caller that ignores the argument
    // keeps the old behaviour, so this cannot break other transports.
    let target;
    try {
      target = await read(deadline);
    } catch (error) {
      error.nativeTargetDiagnostics = { timeoutMs: timeout, elapsedMs: Math.max(0, now() - started),
        observations, stage: "read", recent };
      throw error;
    }
    // Stability is about layout, not about float formatting. Measured on run
    // 48404927038, this loop observed ready=true on every sample with all five
    // conditions true, yet stable=0 and it failed after 45 s. JSON.stringify
    // compared sub-pixel geometry byte for byte: WebKit reports the same box as
    // 46 and 46.00000000000001 across consecutive samples, so two identical
    // layouts never matched. Round the numbers to whole CSS pixels - the smallest
    // unit that can be seen - and compare that.
    const key = target?.ready === true ? JSON.stringify(stableGeometry(target)) : undefined;
    stable = key && key === previous ? stable + 1 : 0;
    previous = key;
    observations++;
    // Store only whitelisted booleans, finite geometry and timings, not page
    // text or arbitrary driver content. Geometry distinguishes offscreen from
    // occluded targets without scrolling or changing the readiness predicate.
    const geometry = {};
    for (const name of ["innerWidth", "innerHeight", "scrollLeft", "scrollY"]) {
      if (Number.isFinite(target?.[name])) geometry[name] = target[name];
    }
    for (const name of ["rect", "wrap", "menuRect"]) {
      const rect = {};
      for (const key of ["x", "y", "top", "right", "bottom", "left", "width", "height"]) {
        if (Number.isFinite(target?.[name]?.[key])) rect[key] = target[name][key];
      }
      if (Object.keys(rect).length) geometry[name] = rect;
    }
    const conditions = {};
    for (const name of ["documentComplete", "fontsLoaded", "elementPresent", "visibleRect", "hitContained"]) {
      if (typeof target?.conditions?.[name] === "boolean") conditions[name] = target.conditions[name];
    }
    recent.push({ ready: target?.ready === true, stableMatches: stable, conditions, geometry,
      readMs: Math.max(0, now() - readStarted), elapsedMs: Math.max(0, now() - started) });
    if (recent.length > 3) recent.shift();
    if (stable >= 2) return target;
    await pause();
  }
  const lastDiag = recent.at(-1);
  const diagSummary = lastDiag ? ` (obs=${observations}, ready=${lastDiag.ready}, stable=${lastDiag.stableMatches}, conditions=${JSON.stringify(lastDiag.conditions)})` : "";
  const error = new Error(`Native target did not settle or remained occluded${diagSummary}`);
  error.nativeTargetDiagnostics = { timeoutMs: timeout, elapsedMs: Math.max(0, now() - started),
    observations, stage: "settle", recent };
  throw error;
}

export async function nativeSafari(capabilities = {}, { beforeSession = async () => {}, retrySetup = async () => {} } = {}) {
  // Never attach iOS to a desktop driver's leftover fixed-port listener.
  const reservation = createServer().listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()));
  const driver = spawn("/usr/bin/safaridriver", ["--diagnose", "-p", String(port)], { stdio: ["ignore", "pipe", "pipe"] });
  let diagnostics = "", lastError, cleanupDiagnostic;
  let cleanupPids = [driver.pid], diagnosticPids = cleanupPids;
  function stopDriver() {
    driver.kill();
    for (const pid of cleanupPids) if (pid !== driver.pid) {
      try { process.kill(pid); } catch (error) {
        if (error.code !== "ESRCH") diagnostics += `\nDriver ${pid} cleanup: ${error.message}`;
      }
    }
  }
  for (const stream of [driver.stdout, driver.stderr]) stream.on("data", chunk => {
    diagnostics = `${diagnostics}${chunk}`.slice(-8000);
    process.stderr.write(chunk);
  });
  driver.on("error", error => { lastError = error; });
  let session;
  // `deadline` is an absolute epoch-ms bound supplied by a caller that owns an
  // outer budget. Without it a single read may outlive that budget: measured on
  // run 48391913625, a /execute/sync read was allowed 60000 ms inside a 45000 ms
  // readiness budget, so the budget could not bound it and the failure surfaced
  // as a driver error instead of a named result.
  async function request(path, body, method = body === undefined ? "GET" : "POST", deadline = undefined) {
    const remaining = boundRequestTimeout(path, deadline);
    // Which budget ran out decides what to fix, and both produce the same words.
    // Measured on run 48863296931: the annotation read only
    //   SafariDriver POST /session/.../execute/sync: The operation was aborted
    //   due to timeout
    // That is true whether the per-path ceiling (safariRequestTimeout) was too
    // low or whether an outer deadline handed this call less time than it needed.
    // Raising a ceiling and correcting a caller are opposite changes, so the
    // source has to be named.
    const budgetSource = Number.isFinite(deadline) ? "outer deadline" : "path ceiling";
    try {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        signal: AbortSignal.timeout(remaining),
        method, headers: { "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const result = await response.json();
      assert.ok(response.ok && !result.value?.error, JSON.stringify(result));
      return result.value;
    } catch (error) {
      throw new Error(
        `SafariDriver ${method} ${path}: ${error.message} (budget ${remaining} ms from ${budgetSource})`,
        { cause: error });
    }
  }
  try {
    let ready = false;
    const startupDeadline = Date.now() + 90000;
    while (Date.now() < startupDeadline) {
      try { await request("/status"); ready = true; break; } catch (error) {
        lastError = error;
        if (driver.exitCode !== null || driver.signalCode !== null) break;
        await delay(250);
      }
    }
    assert.ok(ready, `SafariDriver did not start (exit=${driver.exitCode}, signal=${driver.signalCode}): ${inspect(lastError, { depth: 5 })}; ${diagnostics}`);
    // Observe the launcher's real driver before expensive Simulator boot. This
    // is optional diagnostics: failure must not prevent the W3C session attempt.
    try {
      // Read the listener first: the shim may start its helper after /status.
      const listeners = execFileSync("lsof", ["-nP", "-a", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fp"], { encoding: "utf8", timeout: 5000 });
      diagnostics += `\nListener ownership on port ${port}: ${listeners}`;
      const processes = execFileSync("ps", ["-axww", "-o", "pid=,ppid=,comm="], { encoding: "utf8", timeout: 5000 });
      const listenerIds = new Set([...listeners.matchAll(/^p(\d+)$/gm)].map(([, pid]) => Number(pid)));
      diagnostics += `\nDriver/listener process rows:\n${processes.split("\n").filter(line => /safaridriver/.test(line) || listenerIds.has(Number(line.trim().split(/\s+/)[0]))).join("\n").slice(-5000)}`;
      cleanupPids = [...new Set([...safariDriverPids(processes, driver.pid), ...safariListenerPids(listeners, processes)])];
      diagnosticPids = [...new Set([...cleanupPids, ...safariHttpServicePids(listeners, processes)])];
    } catch (error) { diagnostics += `\nDriver process snapshot unavailable: ${error.message}`; }
    // Host-level session setup on a cold Simulator can time out while the
    // browser's RWI service is still starting. Retry SESSION CREATION once with
    // a real relaunch; product gestures are never replayed.
    let result;
    for (let attempt = 1; !result; attempt++) {
      await beforeSession();
      try {
        result = await request("/session", { capabilities: { alwaysMatch: { browserName: "safari", ...capabilities } } });
      } catch (error) {
        if (attempt >= 2) throw error;
        diagnostics += `\nSession attempt ${attempt} failed: ${error.message}`;
        await retrySetup();
      }
    }
    session = safariSessionId(result.sessionId);
    const path = `/session/${session}`;
    const observedCapabilities = projectSafariCapabilities(result.capabilities);
    return {
      version: observedCapabilities.browserVersion,
      capabilities: observedCapabilities,
      execute: (script, deadline) => request(`${path}/execute/sync`, { script, args: [] }, "POST", deadline),
      goto: url => request(`${path}/url`, { url }),
      screenshot: () => request(`${path}/screenshot`),
      resize: (width, height) => request(`${path}/window/rect`, { width, height }),
      // Closing is not a check, and its failure is not a result about the site.
      // Measured on run 48479524981 (head af486fd): the job died with
      //
      //   SafariDriver DELETE /session/05E80948-...: fetch failed
      //
      // raised from here, at the step that closes the driver before XCUITest
      // takes over normal MobileSafari. stopDriver() runs either way, so by the
      // time DELETE could fail the driver process is already being killed: the
      // closed socket is this function's own doing, not a verdict on the page.
      // Throwing discarded the XCUITest half of the job - the half that would
      // have covered the native touch, scroll and post-scroll input.
      //
      // The failure is still recorded, because a driver that cannot be asked to
      // leave may mean it died early, and that is worth reading.
      async close() {
        try { await request(path, undefined, "DELETE"); }
        catch (error) {
          cleanupDiagnostic = `SafariDriver session close: ${error.message}`;
          // Recorded and printed, never thrown and never swallowed: the caller
          // keeps its XCUITest coverage, and the operator still sees that the
          // driver had to be killed rather than asked to leave.
          process.stderr.write(`${cleanupDiagnostic}\n`);
        }
        finally { stopDriver(); }
        return cleanupDiagnostic;
      },
      get cleanupDiagnostic() { return cleanupDiagnostic; },
    };
  } catch (error) {
    const exited = driver.exitCode !== null || driver.signalCode !== null ? Promise.resolve() : once(driver, "exit").catch(() => {});
    stopDriver();
    await Promise.race([exited, delay(2000)]);
    const log = diagnosticPids.map(pid => safariDriverLog(join(homedir(), "Library/Logs/com.apple.WebDriver"), pid)).join("\n").slice(-12000);
    throw new Error(`${error.message}\nSafariDriver diagnostics (observed PIDs ${diagnosticPids.join(", ")}):\n${diagnostics}\n${log}`, { cause: error });
  }
}
