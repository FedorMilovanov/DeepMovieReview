// Synthetic collision against the exact #178 helper and a real Next child.
// Node 24; argument is a clean exact-a1ad3b6 checkout with npm ci completed.
// This probes local ownership only, NOT iOS, a real site response, or hosted CI.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import vm from 'node:vm';

const project = resolve(process.argv[2] ?? '');
assert.ok(process.argv[2], 'provide a disposable exact #178 checkout with dependencies');
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: project, encoding: 'utf8' }).trim();
assert.equal(head, 'a1ad3b618654eacea798222a8cba8ce2feea3ac8', 'checkout must be the pinned head');
const source = readFileSync(join(project, 'scripts/ios-safari-audit.mjs'), 'utf8');
const committed = execFileSync('git', ['show', `${head}:scripts/ios-safari-audit.mjs`], { cwd: project, encoding: 'utf8' });
assert.equal(source, committed, 'auditor source must match the pinned commit');
const begin = source.indexOf('async function waitForHostServer(');
const end = source.indexOf('\nconst systemEnv', begin);
assert.ok(begin >= 0 && end > begin);
const body = source.slice(begin, end);
const runHelper = (server, url) => vm.runInNewContext(`(${body})`, {
  server, fetch, AbortSignal, setTimeout, Promise, Error,
})(url);

const foreign = createServer((_req, res) => res.end('FOREIGN SERVER WITNESS'));
foreign.listen(0, '127.0.0.1');
await once(foreign, 'listening');
const port = foreign.address().port;
const url = `http://127.0.0.1:${port}/films`;
let child;
try {
  child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '0.0.0.0', '-p', String(port)],
    { cwd: project, stdio: ['ignore', 'pipe', 'pipe'] });
  let logs = '';
  child.stdout.on('data', chunk => { logs += chunk; });
  child.stderr.on('data', chunk => { logs += chunk; });
  const finished = once(child, 'exit');
  assert.equal(await runHelper(child, url), 200);
  assert.equal(await (await fetch(url)).text(), 'FOREIGN SERVER WITNESS');
  const [code] = await finished;
  assert.notEqual(code, 0);
  assert.match(logs, /EADDRINUSE/);
  console.log('OBSERVED: helper accepts foreign HTTP 200 before actual Next child exits EADDRINUSE.');
} finally {
  if (child?.exitCode === null) child.kill();
  await new Promise((resolveClose, reject) => foreign.close(error => error ? reject(error) : resolveClose()));
}

// Same helper, free port, synthetic child that actually owns and serves it.
const owned = spawn(process.execPath, ['-e', `require('http').createServer((q,r)=>r.end('OWNED CONTROL')).listen(${port},'127.0.0.1')`],
  { stdio: 'ignore' });
const ownedExit = once(owned, 'exit');
try {
  assert.equal(await runHelper(owned, url), 200);
  assert.equal(await (await fetch(url)).text(), 'OWNED CONTROL');
  assert.equal(owned.exitCode, null);
  console.log('PASS: free-port synthetic child owns its listener and remains alive.');
} finally {
  if (owned.exitCode === null) owned.kill();
  await ownedExit;
}
