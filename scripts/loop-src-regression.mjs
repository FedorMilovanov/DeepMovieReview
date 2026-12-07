// GM-02 SeamlessLoop source-replacement regression — the browser-level
// negative control requested by ENG in issue #154 (comments 7287791239 /
// 7287985853). Mounts the REAL component in Chromium, swaps the `src` prop on
// the mounted player and asserts that BOTH copies re-point, the new URL is
// actually requested over the network, and the front copy plays — including a
// swap mid-dissolve and a quality off/on cycle. A fetch-sha256 check after a
// reload cannot catch the stale-src path; this test does.
//
// Bundles with esbuild (devDependency, pinned 0.25.10) through its JS API.
// `npm ci` installs the platform binary via the @esbuild/linux-x64 optional
// dependency; esbuild's own postinstall is denied in package.json allowScripts
// (the runner enforces --strict-allow-scripts), which is fine — the binary is
// already present, so no install script is needed. The two URLs serve identical
// bytes on purpose: the variable under test is source identity, not the artistic
// cut. The fixture is VP8 WebM, which every Chromium decodes; the source-identity
// logic under test is codec-independent.
//
// CI diagnostics: on GitHub Actions each failure is also emitted as an
// ::error:: annotation (readable via the check-runs API when runner logs are
// not reachable), and browser pageerrors are captured into the failure detail.
//
// Run: node scripts/loop-src-regression.mjs
// Local override: CHROMIUM_PATH=/path/to/chrome (same as study-evidence.mjs).
import { chromium } from "playwright-core";
import { build } from "esbuild";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = mkdtempSync(join(tmpdir(), "loop-src-"));
const CI = process.env.GITHUB_ACTIONS === "true";
const annotate = (level, msg) => { if (CI) console.log(`::${level}::${String(msg).replace(/\r?\n/g, " ")}`); };
const results = [];
const pageErrors = [];
const record = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) annotate("error", `LOOP_SRC ${name}${detail ? " — " + detail : ""}`);
};

let server, browser;
try {
  // 1. Bundle the real component with React into one browser script.
  const entry = join(tmp, "entry.tsx");
  writeFileSync(entry, `
import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { SeamlessLoop } from ${JSON.stringify(join(root, "src/components/home/seamless-loop.tsx"))};
const mount = createRoot(document.getElementById("root"));
let props = { src: "/old.webm?v=old", poster: "", width: 160, height: 90, playing: true, className: "probe" };
function render() { mount.render(createElement(SeamlessLoop, props)); }
(window as unknown as { __set: (p: Record<string, unknown>) => void }).__set = (next) => { props = { ...props, ...next }; render(); };
render();
`);
  await build({
    entryPoints: [entry],
    bundle: true,
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    outfile: join(tmp, "bundle.js"),
    logLevel: "warning",
    nodePaths: [join(root, "node_modules")],
    absWorkingDir: root,
  });
  const bundle = readFileSync(join(tmp, "bundle.js"));
  const media = readFileSync(join(root, "tests/fixtures/loop-probe.webm"));
  const hits = { old: 0, new: 0 };

  // 2. Tiny origin: the probe page plus the same WebM bytes under two URLs.
  server = createServer((req, res) => {
    const path = (req.url || "/").split("?")[0];
    if (path === "/") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<!doctype html><html><body style="margin:0;background:#000"><div id="root"></div><script src="/bundle.js"></script></body></html>`);
      return;
    }
    if (path === "/bundle.js") {
      res.writeHead(200, { "Content-Type": "text/javascript" });
      res.end(bundle);
      return;
    }
    if (path === "/old.webm" || path === "/new.webm") {
      hits[path === "/old.webm" ? "old" : "new"] += 1;
      const range = req.headers.range;
      if (range) {
        const m = /bytes=(\d+)-(\d*)/.exec(range);
        const start = m ? Number(m[1]) : 0;
        const end = m && m[2] ? Number(m[2]) : media.length - 1;
        res.writeHead(206, { "Content-Type": "video/webm", "Content-Range": `bytes ${start}-${end}/${media.length}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
        res.end(media.subarray(start, end + 1));
      } else {
        res.writeHead(200, { "Content-Type": "video/webm", "Accept-Ranges": "bytes", "Content-Length": media.length });
        res.end(media);
      }
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e && e.message ? e.message : e)));
  const set = (p) => page.evaluate((next) => window.__set(next), p);
  const frontPlaying = () => page.waitForFunction(() => {
    const v = document.querySelector("video[data-playing]");
    return Boolean(v && v.readyState >= 2 && !v.paused);
  }, null, { timeout: 30000 });
  const bothCurrent = (needle) => page.waitForFunction((n) => {
    const vs = [...document.querySelectorAll("video")];
    return vs.length === 2 && vs.every((v) => v.currentSrc.includes(n));
  }, needle, { timeout: 30000 });
  const state = () => page.evaluate(() => [...document.querySelectorAll("video")].map((v) => ({ src: v.currentSrc, paused: v.paused, ready: v.readyState, err: v.error ? v.error.code : 0 })));
  const diag = async (e) => `${e.message} | videos=${JSON.stringify(await state().catch(() => "n/a"))} | pageErrors=${JSON.stringify(pageErrors.slice(0, 3))}`;

  await page.goto(base + "/", { waitUntil: "load" });
  // Mirror the site's crossfade (observatory.css: .heroDepthVideo transition
  // opacity .8s ease) so the seam dissolve is genuinely animating in the probe
  // and its mid-fade state is observable — not an instant opacity flip.
  await page.addStyleTag({ content: ".probe{transition:opacity .8s ease;}" });

  // Phase 1 — mount on old, front plays.
  try {
    await frontPlaying();
    await bothCurrent("v=old");
    assert.ok(hits.old >= 1, "old URL requested");
    record("mount: old source plays", true, `hits.old=${hits.old}`);
  } catch (e) { record("mount: old source plays", false, await diag(e)); }

  // Phase 2 — swap the prop WITHOUT remount: both copies must re-point.
  try {
    await set({ src: "/new.webm?v=new" });
    await bothCurrent("v=new");
    await frontPlaying();
    assert.ok(hits.new >= 1, "new URL actually requested over the network");
    record("src swap: both copies re-point + new URL fetched + front plays", true, `hits.new=${hits.new}`);
  } catch (e) { record("src swap: both copies re-point + new URL fetched + front plays", false, await diag(e)); }

  // Phase 3 — swap mid-dissolve with an OBSERVABLE fading-state receipt
  // (ENG 7290786481: a fixed sleep does not prove the dissolve is still active
  // at the swap). Detect the seam flip, sample BOTH copies mid-fade and require
  // each opacity strictly between 0 and 1, then swap the source while the fade
  // is still in flight — a real barrier, not a phase name.
  try {
    const before = await page.evaluate(() => [...document.querySelectorAll("video")].findIndex((v) => v.hasAttribute("data-playing")));
    await page.evaluate(() => { const v = document.querySelector("video[data-playing]"); v.currentTime = Math.max(0, v.duration - 0.6); });
    await page.waitForFunction((idx) => {
      const now = [...document.querySelectorAll("video")].findIndex((v) => v.hasAttribute("data-playing"));
      return now !== -1 && now !== idx;
    }, before, { timeout: 10000 });
    await page.waitForTimeout(220);
    const fade = await page.evaluate(() => [...document.querySelectorAll("video")].map((v) => Number(getComputedStyle(v).opacity)));
    assert.ok(fade.length === 2 && fade.every((o) => o > 0.02 && o < 0.98), `mid-dissolve: both copies partially visible, got ${JSON.stringify(fade)}`);
    await set({ src: "/old.webm?v=old2" });
    await bothCurrent("v=old2");
    await frontPlaying();
    record("src swap mid-dissolve: fading-state observed + state re-initialised", true, `fade=${fade.map((o) => o.toFixed(2)).join("/")} hits.old=${hits.old}`);
  } catch (e) { record("src swap mid-dissolve: fading-state observed + state re-initialised", false, await diag(e)); }

  // Phase 4 — quality off: everything pauses, no data-playing.
  // The count guard is load-bearing: `[].every(...)` is true, and
  // `waitForFunction` resolves on the first truthy poll, so "every video is
  // paused" passed instantly whenever there were NO videos. A mutant that
  // renders no <video> at all scored PASS here while the other four phases
  // went red. Require the two copies to exist before claiming they paused.
  try {
    await set({ playing: false });
    await page.waitForFunction(() => {
      const vs = [...document.querySelectorAll("video")];
      return vs.length === 2 && vs.every((v) => v.paused && !v.hasAttribute("data-playing"));
    }, null, { timeout: 10000 });
    const receipt = await page.evaluate(() => [...document.querySelectorAll("video")]
      .map((v) => ({ paused: v.paused, playing: v.hasAttribute("data-playing") })));
    assert.ok(receipt.length === 2, `expected 2 video copies, got ${receipt.length}`);
    record("quality off: both copies paused", true,
      `copies=${receipt.length} paused=${receipt.filter((r) => r.paused).length}`);
  } catch (e) { record("quality off: both copies paused", false, await diag(e)); }

  // Phase 5 — quality on again: front resumes on the SAME source.
  try {
    await set({ playing: true });
    await frontPlaying();
    await bothCurrent("v=old2");
    record("quality on: front resumes, source identity kept", true);
  } catch (e) { record("quality on: front resumes, source identity kept", false, await diag(e)); }

  console.log(`REQUESTS old=${hits.old} new=${hits.new}`);
} catch (e) {
  record("setup/runtime (bundle, server or browser launch)", false, `${e && e.message ? e.message : e} | pageErrors=${JSON.stringify(pageErrors.slice(0, 3))}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
  rmSync(tmp, { recursive: true, force: true });
}
const pass = results.length > 0 && results.every(Boolean);
console.log(pass ? "LOOP_SRC_REGRESSION_PASS" : "LOOP_SRC_REGRESSION_FAIL");
annotate("notice", `LOOP_SRC_RESULT ${pass ? "PASS" : "FAIL"} (${results.filter(Boolean).length}/${results.length})`);
process.exit(pass ? 0 : 1);
