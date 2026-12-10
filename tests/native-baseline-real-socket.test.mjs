// Prove the baseline retry with a REAL socket, not an injected stub.
//
// `tests/native-baseline-retry.test.mjs` drives `nativeBaselineHtml` by passing a
// fake `request`. That is the right unit test, and it is not the same thing as
// proof: the real path uses global `fetch`, a real OS connection refusal, and a
// real listening socket whose timing nobody controls.
//
// Measured here on the first run of this test, on this machine:
//   real server: recovered after 424 ms, body correct
//   dead port:   failed closed in 158 ms with the exhaustion message
//
// Why it matters: the native lane has failed twice on `Native HTML baseline
// failed: http://127.0.0.1:3213/films` (runs 48256521856 and 48323567669), and
// the whole fix rests on "a refusal is retried, a wrong answer is not". A stub
// can encode that assumption; only a real socket can falsify it.
//
// The assertions are on behaviour, not on timing constants, so a slower machine
// does not fail this test - only a wrong recovery or an unbounded wait does.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { nativeBaselineHtml } from "../scripts/lib/ios-xctest-gesture.mjs";

const freePort = () => 34000 + Math.floor(Math.random() * 1000);

test("recovers from a real connection refusal once a real server listens", async () => {
  const port = freePort();
  const url = `http://127.0.0.1:${port}/films`;
  const started = Date.now();
  // Start the request against a port with nothing on it: the OS refuses.
  const pending = nativeBaselineHtml(url, { attempts: 30, retryMs: 100 });
  await new Promise(resolve => setTimeout(resolve, 350));
  const server = createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end("<html><body>bootstrap</body></html>");
  });
  await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
  try {
    const html = await pending;
    assert.match(html, /bootstrap/, "the retry must return the live server's body");
    // It cannot have succeeded before there was anything to connect to.
    assert.ok(Date.now() - started >= 300, "recovery must happen after the refusals, not instead of them");
  } finally { server.close(); }
});

test("a port that stays dead fails closed at its bound, with the exhaustion message", async () => {
  const url = `http://127.0.0.1:${freePort()}/films`; // nobody will ever listen here
  const started = Date.now();
  await assert.rejects(
    () => nativeBaselineHtml(url, { attempts: 4, retryMs: 50 }),
    /no connection after 4 attempts/,
    "a dead port must report exhaustion, not hang and not appear to succeed");
  const elapsed = Date.now() - started;
  // The bound is the point: 4 x 50 ms plus connection overhead. If this ever
  // grows into minutes, the retry has become a hang.
  assert.ok(elapsed < 3000, `the dead-port case must stop at its bound, took ${elapsed} ms`);
});

test("a live server answering wrongly is not retried, even over a real socket", async () => {
  const port = freePort();
  let requests = 0;
  const server = createServer((req, res) => {
    requests += 1;
    res.writeHead(500, { "content-type": "text/html" });
    res.end("boom");
  });
  await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
  try {
    await assert.rejects(
      () => nativeBaselineHtml(`http://127.0.0.1:${port}/films`, { attempts: 30, retryMs: 10 }),
      /Native HTML baseline failed/);
    assert.equal(requests, 1, "a 500 is an answer: it must be attempted exactly once");
  } finally { server.close(); }
});
