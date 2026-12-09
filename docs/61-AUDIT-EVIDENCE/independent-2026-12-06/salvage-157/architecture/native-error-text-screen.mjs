// Read-only exact-helper comparison; no Next/iOS process or report-file mutation.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { runInNewContext } from "node:vm";
const before = "a1ad3b618654eacea798222a8cba8ce2feea3ac8";
const after = "eeeb9eba3fc4b24b18fc3310d694205bd843aa77";
const marker = "SYNTHETIC_FETCH_ERROR_PRIVATE_MARKER";
function load(revision, fetchImpl, server = { exitCode: null }) {
  const source = execFileSync("git", ["show", `${revision}:scripts/ios-safari-audit.mjs`], { encoding: "utf8" });
  const start = source.indexOf("async function waitForHostServer(");
  const end = source.indexOf("\nconst systemEnv", start);
  assert.ok(start >= 0 && end > start);
  return runInNewContext(`${source.slice(start, end)}\nwaitForHostServer`, { server, fetch: fetchImpl, AbortSignal, setTimeout });
}
async function failure(fn, url) {
  try { await fn(url, { attempts: 1, delayMs: 1 }); }
  catch (error) { return error.message; }
  assert.fail("Expected a named refusal");
}
const injectedFetch = async () => { throw new Error(marker); };
const previous = await failure(load(before, injectedFetch), "http://synthetic.invalid/films");
const current = await failure(load(after, injectedFetch), "http://synthetic.invalid/films");
assert.ok(previous.includes(marker));
assert.ok(!current.includes(marker));
assert.match(current, /no HTTP response.*at least one attempt was refused/);
const rows = [{ name: "injected-fetch-error", beforeIncludesMarker: true, afterIncludesMarker: false, afterMessage: current }];
const server = createServer((req, res) => { res.statusCode = req.url === "/ok" ? 200 : 503; res.end(marker); });
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
try {
  const message = await failure(load(after, fetch), base + "/films");
  assert.match(message, /last HTTP status 503/);
  assert.ok(!message.includes(marker));
  rows.push({ name: "real-http-503", message, responseBodyMarkerReturned: false });
  const ok = await load(after, fetch)(base + "/ok", { attempts: 1, delayMs: 1 });
  assert.equal(ok, 200);
  rows.push({ name: "real-http-200", status: ok });
  const dead = await failure(load(after, fetch, { exitCode: 1 }), base + "/ok");
  assert.match(dead, /exited \(code 1\) before it served/);
  rows.push({ name: "preexisting-dead-server-state", message: dead });
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
console.log(JSON.stringify({ before, after, rows, limits: "Unmodified helper extraction with isolated lexical server state. Fetch-error injection synthetic; HTTP controls real local TCP. No full audit/report sink, Next/iOS, CodeQL scan or exploitability verdict. Does not close server ownership race." }, null, 2));
