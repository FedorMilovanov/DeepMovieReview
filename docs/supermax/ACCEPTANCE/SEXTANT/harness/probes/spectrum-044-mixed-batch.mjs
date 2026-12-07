// Batch acceptance controls: synthetic manifests made by spectrum-c863-batch-controls.mjs.
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve(process.env.SPECTRUM_ROOT), input = resolve(process.env.FIXTURE_ROOT), out = resolve(process.env.OUTPUT_DIR);
mkdirSync(out, { recursive: true });
const cases = [
  ['na-only', ['empty-boxes'], 1, { passed: 0, notApplicable: 1, failed: 0 }, 'no-sampled-captures'],
  ['na-and-measured', ['empty-boxes', 'opaque-sample-alpha-outside'], 0, { passed: 1, notApplicable: 1, failed: 0 }, null],
  ['na-and-invalid', ['empty-boxes', 'outside-frame'], 1, { passed: 0, notApplicable: 1, failed: 1 }, null],
  ['measured-and-alpha', ['opaque-sample-alpha-outside', 'sample-alpha254'], 1, { passed: 1, notApplicable: 0, failed: 1 }, null],
];
const results = [];
for (const [name, items, expected, counts, error] of cases) {
  const dir = join(out, name); mkdirSync(dir, { recursive: true });
  for (const item of items) cpSync(join(input, item), join(dir, item), { recursive: true });
  const run = spawnSync(process.execPath, [join(root, 'scripts/inspect-rendered-contrast-capture.mjs'), dir], { encoding: 'utf8', timeout: 15000 });
  const report = JSON.parse(run.stdout); writeFileSync(join(out, `${name}.json`), run.stdout);
  assert.equal(run.status, expected, name);
  for (const [k, value] of Object.entries(counts)) assert.equal(report.summary[k], value, `${name}:${k}`);
  if (error) assert.ok(report.errors.some(e => e.code === error));
  results.push({ name, exit: run.status, errors: report.errors, summary: report.summary, captures: report.captures.map(c => ({ manifest: c.manifest, status: c.samplingStatus, integrity: c.captureIntegrityPassed, checkedPixels: c.checkedPixels })) });
}
writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
