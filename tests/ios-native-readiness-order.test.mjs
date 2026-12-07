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

/** A port known before it listens: bind, read it back, close, hand it out. */
async function freePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** A server whose port is reserved but not yet listening. */
async function bootingServer(port, delayMs = 800, { failEvery, filmsStatus = 200, articleStatus = 200 } = {}) {
  const hits = [];
  const server = createServer((req, res) => {
    hits.push(req.url);
    if (failEvery) { res.writeHead(503); res.end("no"); return; }
    const isRoot = req.url === "/";
    const isFilms = req.url === "/films";
    const status = isRoot ? 200 : isFilms ? filmsStatus : articleStatus;
    res.writeHead(status, { "content-type": "text/html; charset=utf-8" });
    res.end(status === 200 ? HTML : "no");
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
  const server = await bootingServer(await freePort());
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
  const server = await bootingServer(await freePort());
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
  const server = await bootingServer(await freePort(), 0, { failEvery: true });
  await server.booted;
  await assert.rejects(
    waitForNativeServer(server.url, { attempts: 3, pause: () => Promise.resolve(), timeoutMs: 500 }),
    /never became ready/,
  );
  await server.close();
});

test("native readiness: readiness never masks a failing route (SEXTANT matrix)", async () => {
  // SEXTANT (#172) set out the three controlled states that separate "the
  // barrier is ordered correctly" from "the barrier weakens the evidence". The
  // delayed-start case is the first test above; these are the other two, because
  // a root 200 is not proof that the routes a reader needs are served.

  // Root 200 and a valid article SSR, but the route-marker page is a 503. The
  // barrier must have been the first request, and the marker baseline must still
  // fail closed rather than inherit the root's health.
  {
    const server = await bootingServer(await freePort(), 0, { filmsStatus: 503 });
    await server.booted;
    await waitForNativeServer(server.url, { attempts: 3, pause: () => Promise.resolve() });
    assert.equal(server.hits[0], "/", "the probe is the first request made");
    await nativeBaselineHtml(`${server.url}/films/the-truman-show/article`);
    await assert.rejects(nativeBaselineHtml(`${server.url}/films`), /Native HTML baseline failed/);
    await server.close();
  }

  // Root 200, article route 503. Readiness must not turn that into a pass.
  {
    const server = await bootingServer(await freePort(), 0, { articleStatus: 503 });
    await server.booted;
    await waitForNativeServer(server.url, { attempts: 3, pause: () => Promise.resolve() });
    await assert.rejects(
      nativeBaselineHtml(`${server.url}/films/the-truman-show/article`),
      /Native HTML baseline failed/,
      "a root probe must not mask a failing article route",
    );
    await server.close();
  }
});
