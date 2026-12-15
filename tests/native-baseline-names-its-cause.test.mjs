import test from "node:test";
import assert from "node:assert/strict";
import { nativeBaselineHtml, describeCause } from "../scripts/lib/ios-xctest-gesture.mjs";

// Measured on run 48479524981 (head af486fd), job Native iOS Safari:
//
//   Native HTML baseline failed:
//     http://127.0.0.1:3213/films/the-truman-show?spoilers=full
//
// The URL and nothing else. The cause had been attached as `{ cause }`, which
// the annotation path never prints because it reports error.message. This is the
// same class of defect as the contrast gate's message naming three of six
// conditions: a failure that cannot say why it failed.

const URL_UNDER_TEST = "http://127.0.0.1:3213/films/the-truman-show?spoilers=full";

function refusing(code, message = "connection refused") {
  return new TypeError("fetch failed", { cause: Object.assign(new Error(message), { code }) });
}

test("a failed baseline names the cause in its message, not only in `cause`", async () => {
  const request = async () => { throw refusing("ECONNREFUSED"); };
  const error = await nativeBaselineHtml(URL_UNDER_TEST, { request, attempts: 2, retryMs: 0 })
    .then(() => null, e => e);
  assert.ok(error, "the call must reject");
  assert.match(error.message, /ECONNREFUSED/,
    "an operator reading the annotation must learn the code without a stack trace");
  assert.match(error.message, /connection refused/);
  // This run exhausted its two attempts, so the preserved cause is the LAST
  // refusal - the same error here, but reached by the other branch. The
  // non-retried branch keeps its own cause, which the next test pins.
  // fetch nests the code one level deeper: TypeError("fetch failed", { cause }). The
  // top-level cause has no .code, which is exactly why describeCause checks both.
  assert.equal(error.cause?.cause?.code, "ECONNREFUSED",
    "the structured cause must still be preserved at the level fetch puts it");
});

test("the non-retried branch preserves the cause it was thrown", async () => {
  const thrown = new Error("the answer was wrong");
  thrown.code = "ERR_ASSERTION";
  const error = await nativeBaselineHtml(URL_UNDER_TEST, {
    request: async () => { throw thrown; }, attempts: 5, retryMs: 0,
  }).then(() => null, e => e);
  assert.equal(error.cause, thrown, "the exact error object must survive, not a copy or a summary");
});

test("the exhausted-retry message names the last refusal", async () => {
  const request = async () => { throw refusing("UND_ERR_SOCKET", "other side closed"); };
  const error = await nativeBaselineHtml(URL_UNDER_TEST, { request, attempts: 3, retryMs: 0 })
    .then(() => null, e => e);
  assert.match(error.message, /no connection after 3 attempts/);
  assert.match(error.message, /last: UND_ERR_SOCKET: other side closed/);
});

test("a real answer is still never retried, and its reason is still named", async () => {
  let calls = 0;
  const request = async () => {
    calls += 1;
    return { status: 503, headers: new Map([["content-type", "text/html"]]), text: async () => "" };
  };
  const error = await nativeBaselineHtml(URL_UNDER_TEST, { request, attempts: 5, retryMs: 0 })
    .then(() => null, e => e);
  assert.equal(calls, 1, "a 503 is a real answer from a live server and must fail on the first attempt");
  assert.match(error.message, /Native baseline must be a real response/,
    "the assertion's own words must survive into the message");
});

test("describeCause survives the shapes fetch actually throws", () => {
  assert.equal(describeCause(refusing("ECONNREFUSED")), "ECONNREFUSED: connection refused");
  assert.equal(describeCause(new Error("plain")), "plain", "a bare error has no code to show");
  assert.equal(describeCause(undefined), "no cause captured");
  assert.equal(describeCause({ message: "socket hang up", code: "ECONNRESET" }), "ECONNRESET: socket hang up");
});

test("a successful baseline is unaffected", async () => {
  const request = async () => ({
    status: 200,
    headers: new Map([["content-type", "text/html; charset=utf-8"]]),
    text: async () => "<html>ok</html>",
  });
  assert.equal(await nativeBaselineHtml(URL_UNDER_TEST, { request, attempts: 1, retryMs: 0 }), "<html>ok</html>");
});
