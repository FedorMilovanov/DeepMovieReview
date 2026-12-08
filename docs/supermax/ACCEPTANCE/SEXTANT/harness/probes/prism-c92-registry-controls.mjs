// Mutates ONLY a compiled scratch checkout and a scratch copy of one image.
// Compile tsconfig.tests.json first; never point this at a real checkout.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve(process.env.SCRATCH_ROOT), out = resolve(process.env.OUTPUT_DIR);
assert.ok(root.startsWith('/tmp/') && root.includes('registry'), 'use a disposable scratch archive under /tmp');
const image = join(root, 'public/og/truman-making-wide.avif'), backup = image + '.sextant-backup';
const js = join(root, '.test-build/src/data/film-share-assets.js');
const originalJs = readFileSync(js, 'utf8'), originalBytes = readFileSync(image), hash = b => createHash('sha256').update(b).digest('hex');
const originalHash = hash(originalBytes); assert.equal(originalBytes.length, 72908); assert.ok(!existsSync(backup));
const marker = 'src: "/og/truman-making-wide.avif",\n            format: "avif",\n            width: 1280,\n            height: 720,\n            byteSize: 72908,';
assert.equal(originalJs.split(marker).length, 2); mkdirSync(out, { recursive: true });
const findings = [];
function run(name, expectedStatus) {
  const args = ['--require', join(root, 'scripts/test-path-alias.cjs'), '--test', '--test-name-pattern=every registered visual asset variant resolves on disk', join(root, '.test-build/tests/regression.test.js')];
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 30000 });
  writeFileSync(join(out, `${name}.stdout.log`), result.stdout); writeFileSync(join(out, `${name}.stderr.log`), result.stderr);
  assert.equal(result.status, expectedStatus, `${name}: ${result.error?.message ?? result.stderr}`);
  assert.match(result.stdout, /tests 1\b/); findings.push({ name, status: result.status });
}
function runSuite(name) {
  const files = ['regression', 'investigation-contract', 'spoiler-contract', 'evidence-reliability', 'evidence-audit', 'docs-numbering'].map(n => join(root, `.test-build/tests/${n}.test.js`));
  const result = spawnSync(process.execPath, ['--require', join(root, 'scripts/test-path-alias.cjs'), '--test', ...files], { cwd: root, encoding: 'utf8', timeout: 30000 });
  writeFileSync(join(out, `${name}.suite.stdout.log`), result.stdout); writeFileSync(join(out, `${name}.suite.stderr.log`), result.stderr);
  findings.at(-1).suiteStatus = result.status;
  findings.at(-1).suiteSummary = result.stdout.split('\n').filter(line => /^ℹ (tests|pass|fail|cancelled|skipped)/.test(line));
  assert.equal(result.error, undefined, `${name} full compiled suite failed to start or timed out`);
}
try {
  run('valid', 0);
  writeFileSync(js, originalJs.replace('byteSize: 72908,', 'byteSize: 73318,'));
  run('stale-byte-size', 1); writeFileSync(js, originalJs);
  renameSync(image, backup); run('missing-generated', 1); renameSync(backup, image);
  writeFileSync(image, Buffer.concat([originalBytes, Buffer.from([0])])); run('size-plus-one', 1); writeFileSync(image, originalBytes);
  const corrupted = Buffer.from(originalBytes); corrupted[0] ^= 0xff; writeFileSync(image, corrupted);
  assert.equal(corrupted.length, originalBytes.length); assert.notEqual(hash(corrupted), originalHash);
  run('same-size-content-corrupt', 0); findings.at(-1).originalSha256 = originalHash; findings.at(-1).corruptedSha256 = hash(corrupted); runSuite('same-size-content-corrupt'); writeFileSync(image, originalBytes);
  renameSync(image, backup); mkdirSync(image); const directoryBytes = statSync(image).size;
  writeFileSync(js, originalJs.replace('byteSize: 72908,', `byteSize: ${directoryBytes},`));
  run('directory-matching-stat-size', 0); findings.at(-1).directorySize = directoryBytes; runSuite('directory-matching-stat-size');
  rmSync(image, { recursive: true }); renameSync(backup, image); writeFileSync(js, originalJs);
  const traversal = marker.replace('/og/truman-making-wide.avif', '/../package.json').replace('            byteSize: 72908,', '');
  writeFileSync(js, originalJs.replace(marker, traversal));
  assert.ok(existsSync(join(root, 'public/../package.json')));
  run('parent-traversal-no-size', 0); findings.at(-1).path = '/../package.json'; runSuite('parent-traversal-no-size');
} finally {
  writeFileSync(js, originalJs);
  if (existsSync(backup)) { if (existsSync(image)) rmSync(image, { recursive: true }); renameSync(backup, image); }
  else writeFileSync(image, originalBytes);
}
assert.equal(hash(readFileSync(image)), originalHash); assert.equal(readFileSync(js, 'utf8'), originalJs);
writeFileSync(join(out, 'results.json'), JSON.stringify({ root, node: process.version, imageRestoredSha256: originalHash, findings }, null, 2));
console.log(JSON.stringify(findings, null, 2));
