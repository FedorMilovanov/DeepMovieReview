// Synthetic control against the actual helper in PR #178, not a browser audit.
// Requires git object 205e11e57aa812094fd5a524031f2baee02df504 locally.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const head = '205e11e57aa812094fd5a524031f2baee02df504';
const source = execFileSync('git', ['show', `${head}:scripts/accessibility-audit.mjs`], { encoding: 'utf8' });
const start = source.indexOf('function withRouteBudget(');
const end = source.indexOf('\n/**', start);
assert.ok(start >= 0 && end > start, 'exact helper must be present');
const withRouteBudget = vm.runInNewContext(`(${source.slice(start, end)})`, {
  AbortController, Promise, setTimeout, clearTimeout, Date, Error,
});
assert.match(source, /withRouteBudget\(`\$\{id\} \$\{route\}`, async \(\) =>/,
  'actual route callback must ignore the supplied signal for this control');

async function control(cooperative) {
  let release;
  let signal;
  let evidence = 'timeout-record';
  const blocked = new Promise(resolve => { release = resolve; });
  const error = await withRouteBudget('synthetic route', async s => {
    signal = s;
    await blocked;
    if (cooperative && s.aborted) return;
    evidence = 'late-work';
  }, 10).then(() => null, e => e);
  assert.equal(error?.budgetExceeded, true);
  assert.equal(signal.aborted, true);
  assert.equal(evidence, 'timeout-record');
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(evidence, cooperative ? 'timeout-record' : 'late-work');
}
await control(false);
await control(true);
console.log('PASS: exact helper requests abort; synthetic work ignoring it can write late.');
console.log('PASS: cooperative synthetic signal check prevents the late write.');
console.log('Not a real Playwright teardown or hosted CI test.');
