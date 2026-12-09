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

// Observe scrolling, font and visual-viewport completion without sending input.
// A cold hosted Simulator can take seconds per SafariDriver round trip, so the
// budget must allow three observations rather than mistaking slow transport for
// unstable layout. Readiness and three identical consecutive samples are still
// mandatory; this does not replay a gesture or relax the hit-test.
//
// The budget is derived from the per-read allowance instead of being a second,
// unrelated number. Three identical samples are mandatory, so the worst case is
// three full reads: a 45 s budget could never accommodate three 60 s reads, and
// CI run 48003401775 failed with the target still reporting "did not settle"
// after the loop had been unable to observe it enough times to try. The budget
// is now exactly what the contract requires, and no larger.
export const SETTLE_SAMPLES = 3;
export const SETTLE_BUDGET_MS = SETTLE_SAMPLES * safariRequestTimeout("/execute/sync");
export async function waitForStableNativeTarget(read, { timeout = SETTLE_BUDGET_MS, now = Date.now,
    pause = () => delay(100), perfNow = () => globalThis.performance?.now?.() ?? null } = {}) {
  const started = now(), deadline = started + timeout;
  const recent = [];
  let previous, stable = 0, observations = 0, expiredReads = 0;
  const diagnostics = () => ({ timeoutMs: timeout, elapsedMs: Math.max(0, now() - started), observations, expiredReads, recent });
  while (now() < deadline) {
    const readStarted = now(), perfReadStarted = perfNow();
    // A read must not outlive the budget that is supposed to bound it. One
    // /execute/sync is allowed 60 s while this whole loop is bounded to 45 s, so
    // the deadline could not prevent the read it was guarding: the abort was
    // raised inside the await, escaped the loop, and discarded every observation
    // collected so far (measured on 47924552060 — a hosted cold Simulator lost
    // the entire settle history and the audit failed with nothing to read).
    // Clamp each read to the remaining budget and record an expired sample.
    // Nothing is relaxed: an expired read is never counted as a sample, and
    // running out of budget still throws.
    const EXPIRED = Symbol("settle-read-expired");
    let target, expiredTimer;
    try {
      // `read` can throw synchronously as well as reject: a caller whose closure
      // hits a TypeError before it produces a promise would otherwise escape with
      // "readPromise.catch is not a function" and destroy the diagnostics instead
      // of failing with them. Found by a differential test that compared the
      // receipt against an independently counted harness.
      const readPromise = Promise.resolve().then(() => read());
      // The race loser may settle later; never let that become an unhandled
      // rejection (the aborting fetch rejects after this loop has moved on).
      readPromise.catch(() => {});
      // The timer must be ref'd while racing: it is the only thing bounding a
      // read that never answers, and an unref'd timer lets a process whose sole
      // pending work is this budget exit before it can expire (measured: exit
      // 13, "unsettled top-level await", with no failure recorded at all). It
      // must also be CLEARED once the race settles — a bare `delay()` timer
      // survives its own race, so every successful read would keep the process
      // alive for up to the remaining budget.
      const budget = new Promise(resolve => { expiredTimer = setTimeout(() => resolve(EXPIRED), Math.max(0, deadline - readStarted)); });
      const outcome = await Promise.race([readPromise, budget]);
      if (outcome === EXPIRED) {
        expiredReads++;
        recent.push({ ready: false, stableMatches: 0, expired: true,
          readMs: Math.max(0, now() - readStarted), elapsedMs: Math.max(0, now() - started) });
        if (recent.length > 3) recent.shift();
        break;
      }
      target = outcome;
    } catch (error) {
      // A read that fails on its own is a real failure: keep failing closed, but
      // keep the evidence that explains it. `diagnostics()` includes the samples
      // collected BEFORE this read aborted — measured on 48011104224, where two
      // fast reads had already shown documentComplete=false and the abort then
      // discarded them, so the receipt could not name the blocked condition.
      // A read that rejects is a real failure, but HOW long it ran against the
      // allowance it was given is what makes the next occurrence diagnosable.
      // Measured on 48205202712: the receipt reported 0 expired reads while the
      // previous sample had completed 110499 ms earlier, so a 60 s allowance was
      // exceeded by 1.84x and the loop's own per-read bound never fired.
      //
      // What that does NOT establish (docs/115): AbortSignal.timeout was shown
      // locally to bound connect, headers and body, and replaying the run's
      // samples with a 20 s allowance fails on the same read 90 s sooner — so
      // neither 'the signal is ignored' nor 'the allowance is too large' explains
      // the stall. Record the pair so the next run can, rather than assert a
      // mechanism here. The elapsed value comes from the same clock the loop
      // already uses, so it is not a second measurement.
      // An attempt that throws is still an attempt. `observations++` runs after the
      // try/catch, so a rejecting read used to be absent from the receipt
      // entirely: a harness that counted calls and a receipt that counted
      // completions disagreed by one every time, and `observations: 6` on
      // 48205202712 meant seven reads. Count the attempt here, where it failed.
      observations++;
      const readElapsedMs = Math.max(0, now() - readStarted);
      const perReadMs = safariRequestTimeout("/execute/sync");
      // The same interval on a monotonic clock. Date.now() can move for reasons
      // that are not elapsed time (a clock correction on a hosted runner), and a
      // receipt that reports only one of the two cannot tell an interval that
      // really was 110499 ms from one that was attributed to the wrong boundary.
      // Measured here: a 500 ms blocked loop moves both clocks by 500 ms and an
      // idle 500 ms timer moves both by 504 ms, so on a healthy runner they agree
      // — which is exactly what makes a disagreement worth reporting.
      const perfElapsedMs = Number.isFinite(perfNow()) ? Math.max(0, perfNow() - perfReadStarted) : null;
      error.nativeTargetDiagnostics = { ...diagnostics(), lastReadError: error.message,
        lastReadElapsedMs: readElapsedMs, perReadTimeoutMs: perReadMs,
        lastReadOverranAllowanceMs: Math.max(0, readElapsedMs - perReadMs),
        ...(perfElapsedMs === null ? {} : { lastReadPerfElapsedMs: Math.round(perfElapsedMs) }) };
      throw error;
    } finally {
      clearTimeout(expiredTimer);
    }
    const key = target?.ready === true ? JSON.stringify(target) : undefined;
    // When two consecutive reads are ready but not identical, WHAT differs is the
    // only thing that explains a loop which reaches ready=true and never reaches
    // three identical samples. Measured on jobs 148008331743 and 147991444749:
    //   obs=28, ready=true, stable=1, all five conditions true
    // i.e. the target was ready and the sample kept changing, and the receipt
    // named neither field. Record the keys whose values differ between this read
    // and the previous one — key names only, never values, and only for keys the
    // caller already returned — so the next occurrence names the moving field.
    let differingKeys;
    if (key !== undefined && previous !== undefined && key !== previous) {
      try {
        const before = JSON.parse(previous), after = target;
        differingKeys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
          .filter((name) => JSON.stringify(before[name]) !== JSON.stringify(after[name]))
          .slice(0, 8);
      } catch { differingKeys = undefined; }
    }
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
    // document.readyState, whitelisted to its three standard values. Measured on
    // 48011104224: five conditions true except documentComplete, twice, and then
    // the transport wedged. "interactive" says the load event is still pending;
    // "loading" says subresources are. Without this the receipt cannot tell a
    // stuck page from a slow one, and the sandbox cannot download the artifact
    // that holds the rest.
    const readinessState = ["loading", "interactive", "complete"].includes(target?.state) ? target.state : undefined;
    // Which subresources are still outstanding when load has not fired. Measured
    // on 48170173796: the target sat at "interactive" with documentComplete false
    // for 71 s and the receipt could not say whether an image, a font, a stylesheet
    // or a same-origin fetch was holding the load event. Bounded to five entries,
    // path only (origin stripped), and only while loading — never page text.
    const pending = Array.isArray(target?.pending)
      ? target.pending.filter((name) => typeof name === "string" && name.startsWith("/")).slice(0, 5)
      : undefined;
    const pendingCount = Number.isInteger(target?.pendingCount) && target.pendingCount >= 0 ? target.pendingCount : undefined;
    recent.push({ ready: target?.ready === true, ...(readinessState ? { readinessState } : {}),
      ...(differingKeys ? { differingKeys } : {}),
      ...(pendingCount ? { pendingCount, pending } : {}), stableMatches: stable, conditions, geometry,
      readMs: Math.max(0, now() - readStarted), elapsedMs: Math.max(0, now() - started) });
    if (recent.length > 3) recent.shift();
    if (stable >= 2) return target;
    await pause();
  }
  // The message must carry the reason. The audit already collected this object
  // and wrote it to summary.json, but on CI 48003401775 the annotation read only
  // "did not settle or remained occluded" — and the artifact holding the rest is
  // not always reachable. Observations, the last unmet conditions and the elapsed
  // time are bounded and text-free, so state them in the message too.
  const detail = diagnostics();
  const last = detail.recent.at(-1);
  const unmet = last && last.conditions
    ? Object.entries(last.conditions).filter(([, ok]) => !ok).map(([name]) => name)
    : [];
  const summary = [
    `observations=${detail.observations}`,
    `expiredReads=${detail.expiredReads}`,
    `elapsedMs=${detail.elapsedMs}/${detail.timeoutMs}`,
    ...(unmet.length ? [`unmet=${unmet.join(",")}`] : []),
    ...(last?.geometry?.innerWidth !== undefined ? [`innerWidth=${last.geometry.innerWidth}`] : []),
    ...(last?.readinessState ? [`readyState=${last.readinessState}`] : []),
    ...(last?.pendingCount ? [`pending=${last.pendingCount}:${(last.pending ?? []).join(",")}`] : []),
  ].join(" ");
  const error = new Error(`Native target did not settle or remained occluded (${summary})`);
  error.nativeTargetDiagnostics = detail;
  throw error;
}

export async function nativeSafari(capabilities = {}, { beforeSession = async () => {}, retrySetup = async () => {} } = {}) {
  // Never attach iOS to a desktop driver's leftover fixed-port listener.
  const reservation = createServer().listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()));
  const driver = spawn("/usr/bin/safaridriver", ["--diagnose", "-p", String(port)], { stdio: ["ignore", "pipe", "pipe"] });
  let diagnostics = "", lastError;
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
  async function request(path, body, method = body === undefined ? "GET" : "POST") {
    try {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        signal: AbortSignal.timeout(safariRequestTimeout(path)),
        method, headers: { "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const result = await response.json();
      assert.ok(response.ok && !result.value?.error, JSON.stringify(result));
      return result.value;
    } catch (error) {
      // A dead socket says nothing on its own. Measured on run 47960168987: the
      // audit failed with `SafariDriver POST /session/…/url: fetch failed` and
      // the annotation carried no evidence of why — while the driver's exit
      // status and the last 8 KB of its own stderr sat in `diagnostics`,
      // captured and unreachable. A socket that dies mid-session is the one case
      // where that output IS the diagnosis, so attach it here instead of only in
      // the outer catch (which is not reached when a later phase swallows the
      // error, as the audit's does).
      const exited = driver.exitCode !== null || driver.signalCode !== null;
      const driverState = exited
        ? `driver exited (code=${driver.exitCode}, signal=${driver.signalCode})`
        : "driver still running";
      throw new Error(
        `SafariDriver ${method} ${path}: ${error.message} — ${driverState}; driver output tail:\n${diagnostics.slice(-4000)}`,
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
      execute: script => request(`${path}/execute/sync`, { script, args: [] }),
      goto: url => request(`${path}/url`, { url }),
      screenshot: () => request(`${path}/screenshot`),
      resize: (width, height) => request(`${path}/window/rect`, { width, height }),
      async close() { try { await request(path, undefined, "DELETE"); } finally { stopDriver(); } },
    };
  } catch (error) {
    const exited = driver.exitCode !== null || driver.signalCode !== null ? Promise.resolve() : once(driver, "exit").catch(() => {});
    stopDriver();
    await Promise.race([exited, delay(2000)]);
    const log = diagnosticPids.map(pid => safariDriverLog(join(homedir(), "Library/Logs/com.apple.WebDriver"), pid)).join("\n").slice(-12000);
    throw new Error(`${error.message}\nSafariDriver diagnostics (observed PIDs ${diagnosticPids.join(", ")}):\n${diagnostics}\n${log}`, { cause: error });
  }
}
