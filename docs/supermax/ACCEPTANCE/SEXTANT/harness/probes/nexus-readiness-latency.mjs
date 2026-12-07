// Synthetic loopback latency sensitivity, not a macOS/Next measurement.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
const mod = await import(pathToFileURL(process.env.MODULE_PATH));
const results = [];
for (const delayMs of [25, 700]) {
  const events = [], timers = new Set();
  const server = createServer((req, res) => {
    events.push({ path: req.url, event: 'request' });
    req.on('aborted', () => events.push({ path: req.url, event: 'client-aborted' }));
    const timer = setTimeout(() => { timers.delete(timer); if (!res.destroyed) { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<html><body>ok</body></html>'); } }, delayMs);
    timers.add(timer);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  let requests = 0, error = null, accepted = false;
  const start = performance.now();
  try { await mod.waitForNativeServer(origin, { request: (...args) => { requests++; return fetch(...args); }, attempts: 2, pause: async () => {} }); accepted = true; }
  catch (e) { error = { message: e.message, cause: e.cause?.name ?? null }; }
  const elapsedMs = Math.round(performance.now() - start);
  for (const timer of timers) clearTimeout(timer);
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  results.push({ delayMs, accepted, requests, elapsedMs, error, events });
}
console.log(JSON.stringify({ modulePath: process.env.MODULE_PATH, node: process.version, results }, null, 2));
assert.equal(results[0].accepted, true, 'fast response positive control');
if (process.env.EXPECT_TIMEOUT === '5000') assert.equal(results[1].accepted, true, 'old default accepts a delayed 200');
else if (process.env.EXPECT_TIMEOUT === '500') { assert.equal(results[1].accepted, false, 'new default should time out'); assert.equal(results[1].requests, 2); assert.equal(results[1].error.cause, 'TimeoutError'); }
else throw new Error('EXPECT_TIMEOUT must be 500 or 5000');
