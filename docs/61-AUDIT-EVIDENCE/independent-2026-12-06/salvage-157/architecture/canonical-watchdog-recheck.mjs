import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ref = process.argv[2] ?? '97607faf8a1f3b79becb2bae8a16a221c2fc496d';
const read = path => execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8' });
const source = read('scripts/accessibility-audit.mjs');
const start = source.indexOf('function writeEvidence() {');
const end = source.indexOf('for (const name of selected)', start);
assert.ok(start >= 0 && end > start);
const excerpt = source.slice(start, end);
const tail = source.slice(source.lastIndexOf('\nwriteEvidence();'));
assert.match(tail, /^\nwriteEvidence\(\);/);
const results = [];
for (const mode of ['clean', 'hang']) {
  const cwd = mkdtempSync(join(tmpdir(), 'dmr-watchdog-recheck-'));
  try {
    const budget = mode === 'clean' ? 5000 : 40;
    const prelude = `import { writeFileSync } from 'node:fs';
const out = ${JSON.stringify(cwd)};
const report = { results: [], failures: [] };
const AUDIT_BUDGET_MS = ${budget};
const auditStarted = Date.now();
const currentEngine = 'chromium', currentTarget = '390px /synthetic';
`;
    const file = join(cwd, 'probe.mjs');
    writeFileSync(file, prelude + excerpt + (mode === 'clean'
      ? '\nwriteEvidence(); process.exitCode = report.failures.length ? 1 : 0;\n'
      : '\nawait new Promise(() => {});\n'));
    // Real process/timer/fs; 1.5s parent ceiling makes an uncleared 5s timer fail.
    const child = spawnSync(process.execPath, [file], {
      cwd, encoding: 'utf8', timeout: 1500, env: { ...process.env, GITHUB_ACTIONS: 'false' },
    });
    assert.ifError(child.error);
    assert.equal(child.status, mode === 'clean' ? 0 : 1);
    const report = JSON.parse(readFileSync(join(cwd, 'summary.json'), 'utf8'));
    assert.equal(report.failures.length, mode === 'clean' ? 0 : 1);
    if (mode === 'hang') assert.match(report.failures[0], /chromium.*390px \/synthetic/);
    results.push({ mode, status: child.status, summaryWritten: true, failures: report.failures.length });
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}
const workflow = read('.github/workflows/ci.yml');
const job = workflow.slice(workflow.indexOf('\n  accessibility-axe:'), workflow.indexOf('\n  assistive-desktop:'));
assert.ok(job.length > 0);
const capMinutes = Number(/timeout-minutes:\s*(\d+)/.exec(job)[1]);
const watchdogMinutes = Number(/A11Y_BUDGET_MS \?\? (\d+) \* 60 \* 1000/.exec(source)[1]);
assert.doesNotMatch(job, /A11Y_BUDGET_MS/);
assert.equal(capMinutes, 20);
const contrastJob = workflow.slice(workflow.indexOf('\n  rendered-contrast:'));
const contrastCapMinutes = Number(/timeout-minutes:\s*(\d+)/.exec(contrastJob)[1]);
assert.doesNotMatch(contrastJob, /A11Y_BUDGET_MS/);
assert.ok(watchdogMinutes > capMinutes);
assert.ok(watchdogMinutes > contrastCapMinutes);
console.log(JSON.stringify({ ref, results,
  closed: 'Prior recursion/uncleared-clean-watchdog defects fixed for exact extracted declarations and clean-tail call',
  residual: { watchdogMinutes, hostedJobCapMinutes: capMinutes, contrastJobCapMinutes: contrastCapMinutes, workflowBudgetOverride: false,
    verdict: 'global watchdog cannot fire before hosted cap; setup/build consume additional cap time' },
  limits: 'Real subprocess controls on exact writer+timer excerpt with injected small duration and synthetic report; no whole browser audit, no hosted reproduction. Cap comparison is source/config evidence.' }, null, 2));
