// Synthetic diagnostic CLI controls only; no browser, CI or WCAG verdict.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const root = resolve(process.env.SPECTRUM_ROOT), out = resolve(process.env.OUTPUT_DIR);
const { PNG } = createRequire(join(root, 'package.json'))('pngjs');
const cli = join(root, 'scripts/inspect-rendered-contrast-capture.mjs');
const sha = b => createHash('sha256').update(b).digest('hex');
function png(alpha) {
  const p = new PNG({ width: 2, height: 2 });
  for (let i = 0; i < 4; i++) { p.data[i*4] = 220; p.data[i*4+1] = 220; p.data[i*4+2] = 220; p.data[i*4+3] = i === 0 ? alpha : 255; }
  return PNG.sync.write(p);
}
const original = png(255), background = png(254);
const rectangle = (x, y, width, height) => ({ id: 1, line: 0, sample: { x, y, width, height }, foreground: [0, 0, 0, 1] });
const definitions = [
  { name: 'empty-directory', empty: true },
  { name: 'opaque-sample-alpha-outside', boxes: [rectangle(1, 1, 1, 1)] },
  { name: 'sample-alpha254', boxes: [rectangle(0, 0, 1, 1)] },
  { name: 'missing-leak-list', boxes: [rectangle(1, 1, 1, 1)], missing: true },
  { name: 'malformed-leak-list', boxes: [rectangle(1, 1, 1, 1)], malformed: true },
  { name: 'completed-with-error', boxes: [rectangle(1, 1, 1, 1)], error: true },
  { name: 'bad-hash', boxes: [rectangle(1, 1, 1, 1)], badHash: true },
  { name: 'outside-frame', boxes: [rectangle(5, 5, 1, 1)] },
  { name: 'zero-width-integer', boxes: [rectangle(0, 0, 0, 1)] },
  { name: 'zero-width-fractional', boxes: [rectangle(0.2, 1, 0, 1)] },
  { name: 'empty-boxes', boxes: [] },
];
mkdirSync(out, { recursive: true });
const results = [];
for (const d of definitions) {
  const dir = join(out, d.name); mkdirSync(dir, { recursive: true });
  if (!d.empty) {
    writeFileSync(join(dir, 'original.png'), original); writeFileSync(join(dir, 'background.png'), background);
    const m = { schema: 'dmr-rendered-contrast-capture/v1', scan: 'synthetic', browser: 'synthetic', browserVersion: 'none', tile: 0, phase: 'foreground-mask', status: 'foreground-leak-check-complete', viewport: { width: 2, height: 2 }, original: { file: 'original.png', sha256: sha(original) }, background: { file: 'background.png', sha256: d.badHash ? '0'.repeat(64) : sha(background) }, leakedBoxIds: d.malformed ? 'none' : [], boxes: d.boxes };
    if (d.missing) delete m.leakedBoxIds;
    if (d.error) m.error = { name: 'Synthetic', message: 'failed previously' };
    writeFileSync(join(dir, 'case-capture.json'), JSON.stringify(m, null, 2));
  }
  const run = spawnSync(process.execPath, [cli, dir], { encoding: 'utf8', timeout: 15000 });
  writeFileSync(join(out, `${d.name}.stdout.json`), run.stdout);
  writeFileSync(join(out, `${d.name}.stderr.txt`), run.stderr);
  let report = null; try { report = JSON.parse(run.stdout); } catch {}
  let single = null;
  if (!d.empty) {
    const one = spawnSync(process.execPath, [cli, join(dir, 'case-capture.json')], { encoding: 'utf8', timeout: 15000 });
    writeFileSync(join(out, `${d.name}.single.stdout.json`), one.stdout);
    writeFileSync(join(out, `${d.name}.single.stderr.txt`), one.stderr);
    let parsed = null; try { parsed = JSON.parse(one.stdout); } catch {}
    single = { status: one.status, sampledRanges: parsed?.sampledRanges, captureIntegrityPassed: parsed?.captureIntegrityPassed };
  }
  results.push({ name: d.name, status: run.status, signal: run.signal, json: !!report, errors: report?.errors, summary: report?.summary, capture: report?.captures?.[0], single, stderrFirstLine: run.stderr.trim().split('\n')[0] });
}
// Same shell fail semantics as GitHub Actions' explicit shell: bash (-e -o pipefail).
for (const name of ['empty-directory', 'opaque-sample-alpha-outside', 'sample-alpha254']) {
  const output = join(out, `${name}.tee.json`);
  const run = spawnSync('bash', ['--noprofile', '--norc', '-e', '-o', 'pipefail', '-c', '"$1" "$2" "$3" | tee "$4" >/dev/null', 'bash', process.execPath, cli, join(out, name), output], { encoding: 'utf8', timeout: 15000 });
  results.push({ name: `${name}-workflow-pipeline`, status: run.status, signal: run.signal, stderrFirstLine: run.stderr.trim().split('\n')[0] });
}
const lookup = name => results.find(x => x.name === name);
assert.equal(lookup('sample-alpha254').status, 1);
assert.equal(lookup('opaque-sample-alpha-outside').status, 0);
assert.equal(lookup('empty-directory').status, 1);
assert.equal(lookup('empty-directory-workflow-pipeline').status, 1);
assert.equal(lookup('opaque-sample-alpha-outside-workflow-pipeline').status, 0);
assert.equal(lookup('sample-alpha254-workflow-pipeline').status, 1);
writeFileSync(join(out, 'results.json'), JSON.stringify({ root, node: process.version, results }, null, 2));
for (const r of results) console.log(JSON.stringify({ name: r.name, status: r.status, json: r.json, errors: r.errors, integrity: r.capture?.captureIntegrityPassed, sampledRanges: r.capture?.sampledRanges, sampledNonOpaque: r.capture?.sampledNonOpaquePixels, stderr: r.stderrFirstLine }));
