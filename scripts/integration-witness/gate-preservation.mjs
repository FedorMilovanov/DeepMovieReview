// Historical, deliberately narrow counterexample; not a release gate.
// Run from the repository root: node scripts/integration-witness/gate-preservation.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const candidate = '34daf42a174e0e5bccaf9e90be41262a026207b6';
const reconciliation = '85959ef62961147756540c9d1a037d14485e2c35';
const read = (ref, path) => execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8' });
const pkg = ref => JSON.parse(read(ref, 'package.json'));
const listed = (command, name) => command.split(/\s+/).includes(`tests/${name}.test.mjs`);
const guards = ['lock-libc', 'brand-name'];
const source = pkg(candidate).scripts.test;
const target = pkg(reconciliation).scripts.test;
for (const name of guards) {
  assert.ok(listed(source, name), `candidate does not explicitly run ${name}`);
  assert.ok(!listed(target, name), `reconciliation no longer demonstrates omission of ${name}`);
  assert.ok(read(reconciliation, `tests/${name}.test.mjs`));
}
console.log('Inventory: both guard files exist; candidate test invokes both; 85959ef invokes neither.');

// Independent positive and negative controls exercise the actual candidate guard,
// not a reimplementation. This isolates the failure from npm / install / browser.
const dir = mkdtempSync(join(tmpdir(), 'dmr-lock-witness-'));
try {
  mkdirSync(join(dir, 'tests'));
  writeFileSync(join(dir, 'tests/lock-libc.test.mjs'), read(candidate, 'tests/lock-libc.test.mjs'));
  const lock = JSON.parse(read(reconciliation, 'package-lock.json'));
  const run = data => {
    writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(data));
    return spawnSync(process.execPath, ['--test', join(dir, 'tests/lock-libc.test.mjs')], { encoding: 'utf8' });
  };
  const healthy = run(lock);
  assert.equal(healthy.status, 0, `healthy lock failed: ${healthy.stdout}\n${healthy.stderr}`);
  const altered = structuredClone(lock);
  const native = altered.packages['node_modules/@next/swc-linux-x64-gnu'];
  assert.deepEqual(native.libc, ['glibc']);
  delete native.libc;
  const mutant = run(altered);
  assert.equal(mutant.status, 1, `mutant did not fail: ${mutant.stdout}\n${mutant.stderr}`);
  assert.match(mutant.stdout, /@next\/swc-linux-x64-gnu/);
  console.log('Guard control: 85959ef lock PASS; remove one libc field => FAIL naming the binding.');
  console.log('Limitation: command inventory is explicit-token only; no npm/CI execution or runtime portability claim.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
