#!/usr/bin/env node
// PULSE · #168 diagnostic: what keeps the window `load` event pending while fonts are preloaded?
// Engine-agnostic (chromium / firefox / webkit — whatever Playwright has installed). Designed to run in CI
// on the WebKit job that times out, and locally on Chromium as the control. Read-only for the app.
//
// usage:
//   ENGINE=webkit BASE_URL=http://127.0.0.1:3213 ROUTES="/,/films/the-truman-show/article?spoilers=full" \
//   [TIMEOUT_MS=30000] [VW=390] [EXECUTABLE=/tmp/chromium] [PW=<node_modules dir>] node scripts/pulse-webkit-font-load-diag.mjs
//
// Per route it prints one JSON line:
//   loadMs           — time to window `load` (null if it never fired within TIMEOUT_MS)
//   readyState       — document.readyState at the end
//   fontsStatus      — document.fonts.status, fontFacesLoaded/total via document.fonts
//   preloadLinks     — <link rel=preload as=font> in DOM: total, fired load, fired error, still pending
//   woff2            — resource-timing entries: count, bytes, unfinished (responseEnd 0)
//   pendingRequests  — Playwright-side requests that neither finished nor failed, with URL tails
//   headPreloadInHtml— whether the preload links were in the server HTML (vs client-inserted by React Float)
import path from "node:path";
import { pathToFileURL } from "node:url";

const ENGINE = process.env.ENGINE || "chromium";
const BASE = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const ROUTES = (process.env.ROUTES || "/").split(",").map((s) => s.trim()).filter(Boolean);
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 30000);
const VW = Number(process.env.VW || 390);
const pwDir = process.env.PW || path.join(process.cwd(), "node_modules");
const pw = await import(pathToFileURL(path.join(pwDir, "playwright-core", "index.mjs")).href).catch(() =>
  import(pathToFileURL(path.join(pwDir, "playwright", "index.mjs")).href),
);
const launcher = pw[ENGINE];
if (!launcher) {
  console.error(`unknown engine ${ENGINE}`);
  process.exit(2);
}
const launchOpts = { headless: true, args: ENGINE === "chromium" ? ["--no-sandbox", "--disable-dev-shm-usage"] : [] };
if (process.env.EXECUTABLE) launchOpts.executablePath = process.env.EXECUTABLE;
const browser = await launcher.launch(launchOpts);

for (const route of ROUTES) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VW <= 480 ? 844 : 900 } });
  await ctx.addInitScript(() => {
    window.__diag = { loadAt: null, preload: new Map(), domLoadedAt: null };
    const mark = (l) => {
      if (!(l instanceof HTMLLinkElement) || l.rel !== "preload" || l.getAttribute("as") !== "font") return;
      if (window.__diag.preload.has(l)) return;
      const rec = { href: l.getAttribute("href"), inserted: Math.round(performance.now()), inHtml: document.readyState === "loading" && !document.currentScript, load: null, error: null };
      window.__diag.preload.set(l, rec);
      l.addEventListener("load", () => (rec.load = Math.round(performance.now())));
      l.addEventListener("error", () => (rec.error = Math.round(performance.now())));
    };
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { mark(n); if (n.querySelectorAll) n.querySelectorAll("link").forEach(mark); } }).observe(document, { childList: true, subtree: true });
    document.addEventListener("DOMContentLoaded", () => { window.__diag.domLoadedAt = Math.round(performance.now()); document.querySelectorAll("link").forEach(mark); });
    window.addEventListener("load", () => (window.__diag.loadAt = Math.round(performance.now())));
  });
  const page = await ctx.newPage();
  const pending = new Map();
  page.on("request", (r) => pending.set(r, { url: r.url(), type: r.resourceType(), t: Date.now() }));
  page.on("requestfinished", (r) => pending.delete(r));
  page.on("requestfailed", (r) => { const p = pending.get(r); if (p) { p.failed = r.failure()?.errorText || "failed"; } });
  const t0 = Date.now();
  let loadMs = null;
  try {
    await page.goto(BASE + route, { waitUntil: "commit", timeout: TIMEOUT_MS });
    await page.waitForLoadState("load", { timeout: TIMEOUT_MS });
    loadMs = Date.now() - t0;
  } catch {
    loadMs = null;
  }
  await page.waitForTimeout(500);
  const snap = await page.evaluate(async () => {
    const d = window.__diag;
    const links = [...d.preload.values()];
    const fonts = document.fonts ? [...document.fonts] : [];
    const woff = performance.getEntriesByType("resource").filter((e) => /\.woff2?(\?|$)/.test(e.name));
    const serverHtmlLinks = [...document.querySelectorAll('link[rel="preload"][as="font"]')].length;
    return {
      readyState: document.readyState,
      domContentLoadedMs: d.domLoadedAt,
      loadEventMs: d.loadAt,
      fontsStatus: document.fonts ? document.fonts.status : "n/a",
      fontFaces: { total: fonts.length, loaded: fonts.filter((f) => f.status === "loaded").length, loading: fonts.filter((f) => f.status === "loading").length, error: fonts.filter((f) => f.status === "error").length },
      preloadLinks: { inDom: serverHtmlLinks, observed: links.length, fromHtml: links.filter((l) => l.inHtml).length, firedLoad: links.filter((l) => l.load != null).length, firedError: links.filter((l) => l.error != null).length, pending: links.filter((l) => l.load == null && l.error == null).map((l) => l.href.split("/").pop()) },
      woff2: { count: woff.length, bytes: woff.reduce((a, e) => a + (e.transferSize || e.encodedBodySize || 0), 0), unfinished: woff.filter((e) => !e.responseEnd).map((e) => e.name.split("/").pop()), names: woff.map((e) => e.name.split("/").pop()) },
    };
  }).catch((e) => ({ evalError: String(e) }));
  const stillPending = [...pending.values()].filter((p) => !p.failed).map((p) => `${p.type}:${p.url.replace(BASE, "").slice(-60)}`);
  const failed = [...pending.values()].filter((p) => p.failed).map((p) => `${p.url.replace(BASE, "").slice(-50)} ${p.failed}`);
  console.log(JSON.stringify({ engine: ENGINE, version: browser.version(), route, vw: VW, loadMs, ...snap, pendingRequests: stillPending, failedRequests: failed }));
  await ctx.close();
}
await browser.close();
