// Exact-source isolated helper screen; not an iOS/Next integration test.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { runInNewContext } from 'node:vm';
const revision = 'a1ad3b618654eacea798222a8cba8ce2feea3ac8';
const source = execFileSync('git', ['show', `${revision}:scripts/ios-safari-audit.mjs`], { encoding: 'utf8' });
const start = source.indexOf('async function waitForHostServer(');
const end = source.indexOf('\nconst systemEnv', start);
assert.ok(start >= 0 && end > start);
const helper = source.slice(start, end);
const owned = { exitCode: null };
let mode = 'live';
const http = createServer((_req, res) => {
  if (mode === 'exit-during-fetch') owned.exitCode = 1;
  res.end('SYNTHETIC RESPONSE - no owned-build identity');
});
await new Promise(resolve => http.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${http.address().port}/films`;
const wait = runInNewContext(`${helper}\nwaitForHostServer`, { server: owned, fetch, AbortSignal, setTimeout });
const rows = [];
try {
  assert.equal(await wait(url, { attempts: 1, delayMs: 1 }), 200);
  rows.push({ case: 'live-response', status: 200, control: 'ordinary success' });
  owned.exitCode = 1;
  await assert.rejects(wait(url, { attempts: 1, delayMs: 1 }), /exited \(code 1\) before it served/);
  rows.push({ case: 'preexisting-exit', result: 'rejects as expected' });
  owned.exitCode = null;
  mode = 'exit-during-fetch';
  const status = await wait(url, { attempts: 1, delayMs: 1 });
  assert.equal(status, 200);
  assert.equal(owned.exitCode, 1);
  rows.push({ case: 'exit-during-fetch', status, ownedExitCodeAtReturn: owned.exitCode,
    observation: 'Helper accepts response even when supplied server state changed to exited during await.' });
} finally {
  http.closeAllConnections();
  await new Promise(resolve => http.close(resolve));
}
console.log(JSON.stringify({ revision, extraction: 'unmodified helper from exact Git object; isolated vm lexical server state', rows,
  limits: 'Real local HTTP, synthetic mutable server.exitCode state, no Next process/iOS/full audit. Demonstrates missing post-fetch recheck; does not establish production port collision, child-exit timing or original hosted failure cause.' }, null, 2));
