import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, symlinkSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fingerprintInventory, validateEvidenceBindings } from '../scripts/lib/evidence-bindings.mjs';

const hash = c => c.repeat(64), revision = 'a'.repeat(40);
function baseline() { return { mode: 'certification', expectedRevision: revision, sourceRevision: revision, sourceClean: true,
  inputBeforeBuild: hash('a'), inputAfterBuild: hash('a'), inputAfterAudit: hash('a'),
  artifactAtBuild: hash('b'), artifactAtLaunch: hash('b'), artifactAfterAudit: hash('b'), captureAtObservation: hash('c'), captureAtPublication: hash('c'),
  ownedOrigin: 'http://127.0.0.1:3217', observedOrigin: 'http://127.0.0.1:3217', processWitness: 'independently-observed' }; }

test('class-level negative controls reject changed inputs, stale artifacts, wrong port and altered diagnostics', () => {
  assert.equal(validateEvidenceBindings(baseline()).consistent, true);
  for (const [name, mutate, pattern] of [
    ['wrong sha', x => x.sourceRevision = 'b'.repeat(40), /revision/],
    ['dirty overlay certification', x => x.sourceClean = false, /revision/],
    ['source change during build', x => x.inputAfterBuild = hash('d'), /during build/],
    ['source change after build', x => x.inputAfterAudit = hash('d'), /after build/],
    ['stale build at launch', x => x.artifactAtBuild = hash('d'), /stale or substituted/],
    ['artifact swapped', x => x.artifactAfterAudit = hash('d'), /artifact changed/],
    ['other server', x => x.observedOrigin = 'http://127.0.0.1:3218', /origin differs/],
    ['unknown process', x => x.processWitness = 'self-reported', /not independently/],
    ['image swapped', x => x.captureAtPublication = hash('d'), /diagnostic changed/],
    ['missing measurement', x => delete x.inputBeforeBuild, /missing/],
  ]) {
    const x = baseline(); mutate(x); const result = validateEvidenceBindings(x);
    assert.equal(result.consistent, false, name); assert.match(result.errors.join('; '), pattern, name);
  }
  // An identified archive/overlay is useful research; it is NOT a clean release.
  const research = { ...baseline(), mode: 'research', sourceRevision: null, sourceClean: false };
  assert.equal(validateEvidenceBindings(research).consistent, true);
  assert.equal(validateEvidenceBindings({ ...research, mode: 'certification' }).consistent, false);
});

test('explicit inventory detects file changes and rejects missing, alias and symlink inputs', () => {
  const root = mkdtempSync(join(tmpdir(), 'dmr-input-'));
  try {
    mkdirSync(join(root, 'dir')); writeFileSync(join(root, 'dir', 'input'), 'one');
    const a = fingerprintInventory(root, ['dir/input']);
    assert.deepEqual(a, fingerprintInventory(root, ['dir/input']));
    writeFileSync(join(root, 'dir', 'input'), 'two');
    assert.notEqual(a.sha256, fingerprintInventory(root, ['dir/input']).sha256);
    assert.throws(() => fingerprintInventory(root, ['../outside']));
    assert.throws(() => fingerprintInventory(root, ['missing']));
    assert.throws(() => fingerprintInventory(root, ['dir/input', 'dir/../dir/input']));
    symlinkSync('dir', join(root, 'link')); assert.throws(() => fingerprintInventory(root, ['link/input']), /Symlink/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
