import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { nativeBaselineHtml, waitForNativeServer } from "../scripts/lib/ios-xctest-gesture.mjs";

/**
 * Order regression control for native readiness (SEXTANT, PR #172).
 *
 * The defect this pins is not "does the barrier work" — it does, and calling it
 * directly proved that while the product was still broken. The defect is
 * *ordering*: `runNativeGestureXCTest` fetched the FULL/NONE article baselines
 * before asserting readiness, so a server that was still booting failed the very
 * first fetch with no probe ever made. A direct-call test cannot see that, which
 * is precisely why it survived.
 *
 * These cases therefore drive a real server that is **not listening yet** and
 * comes up 800 ms later, the way `next start` boots underneath the audit.
 */

const HTML = `<html><head><title>t</title></head><body>
<section id="a" aria-labelledby="a-t"><h2 id="a-t">A</h2></section>
<section id="b" aria-labelledby="b-t"><h2 id="b-t">B</h2></section></body></html>`;

/** A fixed port, bound 800 ms after the caller starts using it. */
async function bootingServer(port, delayMs = 800, { failEvery } = {}) {
  const hits = [];
  const server = createServer((req, res) => {
    hits.push(req.url);
    if (failEvery) { res.writeHead(503); res.end("no"); return; }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(HTML);
  });
  const booted = new Promise((resolve, reject) => {
    setTimeout(() => {
      server.on("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    }, delayMs);
  });
  return { url: `http://127.0.0.1:${port}`, hits, booted, close: () => new Promise((r) => server.close(r)) };
}

test("native readiness: a fetch that precedes the barrier fails on a booting server", async () => {
  // This is the witness. If it ever stops failing, the reproduction has drifted
  // and the ordering guard below is measuring nothing.
  const server = await bootingServer(3501);
  let threw = false;
  try {
    await nativeBaselineHtml(`${server.url}/films`);
  } catch {
    threw = true;
  }
  assert.equal(threw, true, "an unfixed order must reproduce: the fetch beats the boot");
  assert.equal(server.hits.length, 0, "the server never answered, so it recorded no hit");
  await server.booted;
  await server.close();
});

test("native readiness: the barrier first, then the same fetch, reaches a booting server", async () => {
  const server = await bootingServer(3502);
  await waitForNativeServer(server.url, { attempts: 40, pause: () => new Promise((r) => setTimeout(r, 100)) });
  const body = await nativeBaselineHtml(`${server.url}/films`);
  assert.match(body, /<section/, "the baseline is a real response from the late server");
  assert.ok(server.hits.length >= 2, `one probe plus one fetch at minimum, got ${server.hits.length}`);
  await server.booted;
  await server.close();
});

test("native readiness: a server that answers 503 is never ready", async () => {
  // Fail-closed. Root 200 is not proof that every route is ready, so this only
  // claims what it can: an erroring server must not pass the barrier.
  const server = await bootingServer(3503, 0, { failEvery: true });
  await server.booted;
  await assert.rejects(
    waitForNativeServer(server.url, { attempts: 3, pause: () => Promise.resolve(), timeoutMs: 500 }),
    /never became ready/,
  );
  await server.close();
});
