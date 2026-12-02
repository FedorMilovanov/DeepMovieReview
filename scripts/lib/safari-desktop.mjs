// Real desktop Safari without WebDriver's remote-control window. Native keyboard
// and VoiceOver remain the interaction path; JavaScript is only a read-only probe.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const executeFile = promisify(execFile);
const nativeRun = async (file, args) => (await executeFile(file, args, { timeout: 20000, maxBuffer: 8 * 1024 * 1024 })).stdout.trim();
// A closed set of read-only sources: neither URL data nor arbitrary caller code
// can enter JavaScript construction. Compare returned navigation data in Node.
const probes = Object.freeze({
  ready: "JSON.stringify({href:location.href,readyState:document.readyState,fonts:document.fonts.status})",
  geometry: "JSON.stringify({width:innerWidth,outer:outerWidth,dpr:devicePixelRatio,scroll:document.documentElement.scrollWidth})",
  focus: "JSON.stringify((() => { const el = document.activeElement; return el ? {tag: el.tagName, text: (el.textContent || '').trim().slice(0, 80), href: el.getAttribute('href'), className: el.className} : null; })())",
  sceneSupport: "JSON.stringify(document.querySelector('#scene-truman-sc-day-10909 .filmSceneSupports')?.open ?? null)",
  // R48 / D57: read ONLY on the timeout path, never per poll. The leg was already
  // named (D51); this names the holder — which load-blocking resource never
  // finished. Bounded so the whole payload still fits one annotation.
  // R51 / D60: the first live payload (run 46905120054, /making) came back with
  // resources:[] and images:[] — nothing was pending at all. So the next question
  // is whether the load event fired: navigation.loadEventStart separates "load
  // fired but readyState is stale in the probe" from "load never fired", and
  // navigation.type exposes a back_forward (bfcache) restore.
  pending: "JSON.stringify((() => { const short = n => String(n).split('/').pop().slice(0, 60); const resources = performance.getEntriesByType('resource').filter(e => e.responseEnd === 0).slice(0, 5).map(e => ({ name: short(e.name), type: e.initiatorType })); const images = [...document.images].filter(i => !i.complete).slice(0, 5).map(i => ({ src: short(i.currentSrc || i.src), loading: i.loading })); const nav = performance.getEntriesByType('navigation')[0] || null; const round = v => (typeof v === 'number' ? Math.round(v) : null); return { resources, images, resourceCount: performance.getEntriesByType('resource').length, imageCount: document.images.length, loadFired: nav ? nav.loadEventStart > 0 : null, navigation: nav ? { type: nav.type, responseEnd: round(nav.responseEnd), domContentLoaded: round(nav.domContentLoadedEventEnd), loadEventStart: round(nav.loadEventStart), loadEventEnd: round(nav.loadEventEnd) } : null }; })())",
});
export function safariProbe(name) {
  assert.ok(Object.hasOwn(probes, name), "Unknown native Safari read-only probe");
  return probes[name];
}

// The native readiness deadline is a fixed contract: 90 s for href + readyState +
// fonts to agree. The values are injectable ONLY so a test can exercise the
// timeout path quickly; the defaults are pinned by a regression gate and must
// never be lowered to make a slow hosted runner pass (D49/D51).
export const SAFARI_READINESS_TIMEOUT_MS = 90000;
export const SAFARI_READINESS_POLL_MS = 100;

export async function safariDesktop({
  run = nativeRun,
  ci = process.env.GITHUB_ACTIONS === "true",
  readinessTimeoutMs = SAFARI_READINESS_TIMEOUT_MS,
  readinessPollMs = SAFARI_READINESS_POLL_MS,
} = {}) {
  const osa = (script, ...args) => run("/usr/bin/osascript", ["-e", script, ...args.map(String)]);
  let previous, changed = false, windowId;
  async function restorePreference() {
    if (!changed) return;
    if (previous === undefined) await run("defaults", ["delete", "com.apple.Safari", "AllowJavaScriptFromAppleEvents"]);
    else await run("defaults", ["write", "com.apple.Safari", "AllowJavaScriptFromAppleEvents", "-bool", previous === "1" ? "true" : "false"]);
    changed = false;
  }
  async function close() {
    try {
      if (windowId) await osa('on run argv\ntell application "Safari"\nif exists window id (item 1 of argv as integer) then close window id (item 1 of argv as integer)\nend tell\nend run', windowId);
    } finally { await restorePreference(); }
  }
  try {
    try { previous = await run("defaults", ["read", "com.apple.Safari", "AllowJavaScriptFromAppleEvents"]); }
    catch (error) { if (error.code !== 1) throw error; }
    if (previous !== "1") {
      assert.ok(ci, "Enable Safari Develop > Allow JavaScript from Apple Events before a local audit; local preferences are not changed automatically");
      changed = true;
      await run("defaults", ["write", "com.apple.Safari", "AllowJavaScriptFromAppleEvents", "-bool", "true"]);
      await osa('tell application "Safari" to quit');
    }
    windowId = Number(await osa('tell application "Safari"\nactivate\nmake new document with properties {URL:"about:blank"}\nreturn id of front window\nend tell'));
    assert.ok(Number.isSafeInteger(windowId) && windowId > 0, "Safari did not create a native window");
    const version = await osa('tell application "Safari" to get version');
    assert.match(version, /^\d+\./, "Native Safari version is missing");
    async function read(name) {
      const value = await osa('on run argv\ntell application "Safari" to do JavaScript (item 2 of argv) in current tab of window id (item 1 of argv as integer)\nend run', windowId, safariProbe(name));
      return JSON.parse(value);
    }
    return {
      version, control: "Safari Apple Events + native keyboard; OS window PNG",
      geometry: () => read("geometry"),
      // Read-only native focus identity and disclosure state; input remains VoiceOver's.
      focus: () => read("focus"),
      sceneSupport: () => read("sceneSupport"),
      async goto(url) {
        await osa('on run argv\ntell application "Safari" to set URL of current tab of window id (item 1 of argv as integer) to item 2 of argv\nend run', windowId, url);
        const deadline = Date.now() + readinessTimeoutMs;
        // D51: a bare URL in the timeout made the hosted failure unattributable —
        // it could not say whether href, readyState or fonts was the stuck leg.
        // Keep the last observed probe so the next timeout names the exact leg.
        let last;
        while (Date.now() < deadline) {
          last = await read("ready");
          if (last.href === url && last.readyState === "complete" && last.fonts === "loaded") return;
          await delay(readinessPollMs);
        }
        // D57: the stuck leg alone still left the holder unknown. Two hosted
        // failures (/making on 65e2871, /films on 4c41bcd) both reported
        // readyState:interactive with fonts loaded, while chromium loaded both
        // routes in 226-312 ms with nothing pending. Name the unfinished
        // resources so the stand owner can see what Safari was waiting for.
        let unfinished;
        try { unfinished = await read("pending"); }
        catch (error) { unfinished = { probeError: String(error?.message ?? error) }; }
        throw new Error(`Native Safari page/fonts readiness timed out: ${url}; last observed ${JSON.stringify(last ?? null)}; unfinished ${JSON.stringify(unfinished)}`);
      },
      async resize(width, height) {
        assert.ok(Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0);
        await osa('on run argv\ntell application "Safari" to set bounds of window id (item 1 of argv as integer) to {0, 25, (item 2 of argv as integer), (item 3 of argv as integer) + 25}\nend run', windowId, width, height);
      },
      async screenshot() {
        const bounds = (await osa('on run argv\ntell application "Safari" to get bounds of window id (item 1 of argv as integer)\nend run', windowId)).split(",").map(Number);
        assert.ok(bounds.length === 4 && bounds.every(Number.isFinite), "Invalid native Safari window bounds");
        const [x, y, right, bottom] = bounds;
        assert.ok(right > x && bottom > y);
        const directory = mkdtempSync(join(tmpdir(), "dmr-safari-screen-"));
        try {
          const file = join(directory, "window.png");
          await run("/usr/sbin/screencapture", ["-x", "-R", `${x},${y},${right - x},${bottom - y}`, file]);
          const bytes = readFileSync(file);
          assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "Native capture is not PNG");
          return bytes.toString("base64");
        } finally { rmSync(directory, { recursive: true, force: true }); }
      },
      close,
    };
  } catch (error) {
    try { await close(); }
    catch (cleanup) { throw new AggregateError([error, cleanup], "Native Safari setup and preference restoration failed"); }
    throw error;
  }
}
