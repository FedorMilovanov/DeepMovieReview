import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Source downloaded separately using gh contents API at the exact donor SHA.
// Executes exact writer+watchdog declarations; browser and timer scheduling are
// deliberately stubbed. This is not a whole-browser audit run.
const source = readFileSync(process.argv[2], 'utf8');
const start = source.indexOf('function writeEvidence() {');
const end = source.indexOf('for (const name of selected)', start);
assert.ok(start >= 0 && end > start);
let callback;
let writes = 0;
let clears = 0;
const messages = [];
const report = { results: [], failures: [] };
const context = vm.createContext({
  AUDIT_BUDGET_MS: 900000, auditStarted: Date.now(),
  currentEngine: 'chromium', currentTarget: '390px /films/the-truman-show',
  report, out: '/unused',
  setTimeout(fn) { callback = fn; return 123; },
  clearTimeout() { clears++; },
  writeFileSync() { writes++; },
  console: { error(message) { messages.push(message); } },
  process: { env: {}, exit(code) { throw new Error(`EXIT:${code}`); } },
});
vm.runInContext(source.slice(start, end), context);
assert.equal(typeof callback, 'function');
assert.throws(() => vm.runInContext('writeEvidence()', context), /Maximum call stack size exceeded/);
assert.ok(clears > 1);
assert.equal(writes, 0);
assert.throws(() => callback(), /EXIT:1/);
assert.equal(writes, 0);
assert.equal(report.failures.length, 1);
assert.match(messages[0], /chromium.*390px/);
// Normal bottom path never calls writer or clears the ref'd watchdog.
const bottom = source.slice(source.lastIndexOf('writeFileSync(`${out}/summary.json`'));
assert.ok(bottom.startsWith('writeFileSync'));
assert.doesNotMatch(bottom, /clearTimeout|writeEvidence\(\)/);
console.log(JSON.stringify({
  donor: 'e7756530b797d471712262d192a736dff3d5ef5b',
  scope: 'exact extracted writer+watchdog, injected scheduler/fs/process; normal tail source assertion',
  directWriter: 'RangeError: Maximum call stack size exceeded',
  watchdog: { exitCode: 1, writes, failures: report.failures.length, routeMessageRetained: true },
  normalTail: 'writes summary directly but leaves refd watchdog scheduled',
  consequence: 'timeout loses summary; normal completion can wait for watchdog and subsequently fail',
}, null, 2));
