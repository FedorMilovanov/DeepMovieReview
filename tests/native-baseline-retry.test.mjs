// A refused baseline connection is a startup race; a wrong answer is not.
//
// Measured twice on this branch, from two different entry points:
//   run 48256521856 - `Native HTML baseline failed: http://127.0.0.1:3213/films`
//   run 48323567669 (job 148475928369) - the same, after a readiness gate had
//   been added to scripts/ios-safari-audit.mjs.
//
// The first fix waited in one call path. The baselines are fetched from
// scripts/lib/ios-xctest-gesture.mjs (lines 211 and 220) as well, so the wait did
// not cover them - the second failure proved it. The retry now lives in
// nativeBaselineHtml itself, which every path goes through.
//
// The asymmetry is the point: `next start` opens its listening socket before it
// can serve, so a connection refusal inside that window is a race. A 500, a
// non-HTML body or a missing marker is a live server's real answer and must fail
// on the first attempt. This is asserted in both directions.
import test from "node:test";
import assert from "node:assert/strict";
import { nativeBaselineHtml } from "../scripts/lib/ios-xctest-gesture.mjs";

const htmlResponse = (body = "<html><body>ok</body></html>") => ({
  status: 200, headers: { get: () => "text/html; charset=utf-8" }, text: async () => body,
});

const refusal = () => Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:3213"), { code: "ECONNREFUSED" });

test("a refused connection is retried until the server accepts", async () => {
  let attempts = 0;
  const request = async () => {
    attempts += 1;
    // Refuse twice, as `next start` does while it binds but cannot serve.
    if (attempts <= 2) throw refusal();
    return htmlResponse();
  };
  const html = await nativeBaselineHtml("http://127.0.0.1:3213/films", { request, retryMs: 1 });
  assert.match(html, /ok/);
  assert.equal(attempts, 3, "the gate must retry a refusal rather than give up on it");
});

test("a wrong answer from a live server is not retried", async () => {
  // 500: the server answered. Retrying would turn a product failure into a
  // 30-second wait and then the same failure with a misleading cause.
  let attempts = 0;
  const request = async () => {
    attempts += 1;
    return { status: 500, headers: { get: () => "text/html" }, text: async () => "boom" };
  };
  await assert.rejects(
    () => nativeBaselineHtml("http://127.0.0.1:3213/films", { request, retryMs: 1 }),
    /Native HTML baseline failed/);
  assert.equal(attempts, 1, "a 500 must fail immediately");
});

test("a missing marker still fails, and says so", async () => {
  // The route-marker path relies on this: a live server returning the wrong page
  // must not be retried into a timeout.
  const request = async () => htmlResponse("<html><body>not the page</body></html>");
  const { validateNativeRouteMarker } = await import("../scripts/lib/ios-xctest-gesture.mjs");
  assert.throws(() => validateNativeRouteMarker("<html><body>not the page</body></html>", "Индекс предпросмотра"),
    /marker is absent/);
  // And the fetch itself succeeds, so the failure is attributed to the content.
  assert.match(await nativeBaselineHtml("http://x/films", { request, retryMs: 1 }), /not the page/);
});

test("exhausting the window reports exhaustion, not a bare failure", async () => {
  let attempts = 0;
  await assert.rejects(
    () => nativeBaselineHtml("http://127.0.0.1:3213/films", {
      request: async () => { attempts += 1; throw refusal(); }, attempts: 3, retryMs: 1 }),
    /no connection after 3 attempts/);
  assert.equal(attempts, 3, "it must stop at the bound instead of retrying forever");
});
