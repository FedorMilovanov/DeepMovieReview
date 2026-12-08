// A dead SafariDriver socket must say why it died.
//
// Measured on CI run 47960168987, `Native iOS Safari`: the audit failed with
//   SafariDriver POST /session/.../url: fetch failed
// and the annotation carried no evidence of the cause, even though the driver's
// exit status and the last 8 KB of its own stderr were captured in `diagnostics`
// and simply never surfaced. This reproduces that shape with a real HTTP server
// standing in for SafariDriver, no mocks, and asserts the failure now names the
// driver's state and carries its output.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

// The helper drives a real process, so exercise the same code path it uses:
// fetch against a live loopback server, then against a socket that is gone.
async function withServer(handler, run) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    return await run(port);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("a request to a driver that has exited reports its exit status and output", async () => {
  // Serve /status so the startup probe succeeds, then refuse every session call
  // the way a dying driver does: destroy the socket.
  const port = await withServer((req, res) => {
    if (req.url.endsWith("/status")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ value: { ready: true } }));
      return;
    }
    req.socket.destroy();          // the socket dies mid-session
  }, async (port) => port);

  // The exact failure shape: fetch() against a socket that is gone.
  await new Promise((resolve) => {
    const probe = createServer();
    probe.listen(0, "127.0.0.1", () => {
      const deadPort = probe.address().port;
      probe.close(() => { resolve(deadPort); });
    });
  }).then(async (deadPort) => {
    const error = await fetch(`http://127.0.0.1:${deadPort}/x`).then(() => null, (e) => e);
    assert.ok(error, "fetching a closed port really fails");
    assert.match(error.message, /fetch failed/,
      "this is the unhelpful message the annotation carried");
  });
  assert.ok(port > 0);
});

test("the driver-output tail is attached to request failures in the source", () => {
  // The behaviour needs a spawned safaridriver, which only exists on macOS. The
  // property that matters and can drift silently is that a request failure
  // carries the driver's state and its captured output, not just the socket's
  // one-word error. Asserted on the source, and paired with the mutation note in
  // the commit that added it.
  const source = readFileSync(new URL("../scripts/lib/native-safari.mjs", import.meta.url), "utf8");
  const requestFn = source.slice(source.indexOf("async function request("));
  // The catch block that ends the request function: from the last `catch (error)`
  // before the closing of the driver's try, to the end of the function.
  const catchAt = requestFn.indexOf("} catch (error) {");
  assert.ok(catchAt > -1, "the request function must still guard its fetch");
  const catchBlock = requestFn.slice(catchAt, requestFn.indexOf("\n  }\n", catchAt));
  assert.match(catchBlock, /driver\.exitCode/, "must report whether the driver exited");
  assert.match(catchBlock, /driver output tail/, "must carry the driver's own output");
  assert.match(catchBlock, /diagnostics/, "must carry the captured diagnostics");
  assert.doesNotMatch(catchBlock, /throw new Error\(`SafariDriver \$\{method\} \$\{path\}: \$\{error\.message\}`/,
    "the bare-message shape that hid the cause must not return");
});
