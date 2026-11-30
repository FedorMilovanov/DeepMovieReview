// GM-02 SeamlessLoop source-replacement regression — the browser-level
// negative control requested by ENG in issue #154 (comments 7287791239 /
// 7287985853). Mounts the REAL component in Chromium, swaps the `src` prop on
// the mounted player and asserts that BOTH copies re-point, the new URL is
// actually requested over the network, and the front copy plays — including a
// swap mid-dissolve and a quality off/on cycle. A fetch-sha256 check after a
// reload cannot catch the stale-src path; this test does.
//
// Bundles with a pinned esbuild via npx (no package.json/lock change). The two
// URLs serve identical bytes on purpose: the variable under test is source
// identity, not the artistic cut. The fixture is VP8 WebM, which every Chromium
// decodes — Playwright's bundled Chromium ships no H.264, and the source-
// identity logic under test is codec-independent.
//
// Run: node scripts/loop-src-regression.mjs
// Local override: CHROMIUM_PATH=/path/to/chrome (same as study-evidence.mjs).
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = mkdtempSync(join(tmpdir(), "loop-src-"));
const results = [];
const record = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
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
  execFileSync("npx", ["--yes", "esbuild@0.25.10", entry, "--bundle", "--format=iife", "--jsx=automatic", `--outfile=${join(tmp, "bundle.js")}`, "--log-level=warning"], {
    cwd: root,
    env: { ...process.env, NODE_PATH: join(root, "node_modules") },
    stdio: "inherit",
  });
  const bundle = readFileSync(join(tmp, "bundle.js"));
  const media = readFileSync(join(root, "tests/fixtures/loop-probe.webm"));
  const hits = { old: 0, new: 0 };

  // 2. Tiny origin: the probe page plus the same MP4 bytes under two URLs.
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

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage();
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

  await page.goto(base + "/", { waitUntil: "load" });

  // Phase 1 — mount on old, front plays.
  try {
    await frontPlaying();
    await bothCurrent("v=old");
    assert.ok(hits.old >= 1, "old URL requested");
    record("mount: old source plays", true, `hits.old=${hits.old}`);
  } catch (e) { record("mount: old source plays", false, e.message + " " + JSON.stringify(await state())); }

  // Phase 2 — swap the prop WITHOUT remount: both copies must re-point.
  try {
    await set({ src: "/new.webm?v=new" });
    await bothCurrent("v=new");
    await frontPlaying();
    assert.ok(hits.new >= 1, "new URL actually requested over the network");
    record("src swap: both copies re-point + new URL fetched + front plays", true, `hits.new=${hits.new}`);
  } catch (e) { record("src swap: both copies re-point + new URL fetched + front plays", false, e.message + " " + JSON.stringify(await state())); }

  // Phase 3 — swap mid-dissolve (front near its end, back fading in).
  try {
    await page.evaluate(() => { const v = document.querySelector("video[data-playing]"); v.currentTime = Math.max(0, v.duration - 0.4); });
    await page.waitForTimeout(400);
    await set({ src: "/old.webm?v=old2" });
    await bothCurrent("v=old2");
    await frontPlaying();
    record("src swap mid-dissolve: state re-initialised, front plays", true, `hits.old=${hits.old}`);
  } catch (e) { record("src swap mid-dissolve: state re-initialised, front plays", false, e.message + " " + JSON.stringify(await state())); }

  // Phase 4 — quality off: everything pauses, no data-playing.
  try {
    await set({ playing: false });
    await page.waitForFunction(() => [...document.querySelectorAll("video")].every((v) => v.paused && !v.hasAttribute("data-playing")), null, { timeout: 10000 });
    record("quality off: both copies paused", true);
  } catch (e) { record("quality off: both copies paused", false, e.message); }

  // Phase 5 — quality on again: front resumes on the SAME source.
  try {
    await set({ playing: true });
    await frontPlaying();
    await bothCurrent("v=old2");
    record("quality on: front resumes, source identity kept", true);
  } catch (e) { record("quality on: front resumes, source identity kept", false, e.message); }

  console.log(`REQUESTS old=${hits.old} new=${hits.new}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
  rmSync(tmp, { recursive: true, force: true });
}
console.log(results.every(Boolean) ? "LOOP_SRC_REGRESSION_PASS" : "LOOP_SRC_REGRESSION_FAIL");
process.exit(results.every(Boolean) ? 0 : 1);
