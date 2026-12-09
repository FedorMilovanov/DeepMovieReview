import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { checkEvidenceSource } from '../scripts/evidence-source-identity.mjs';

test('rejects parent checkout, dirty overlay and mismatched revision; clean source passes', () => {
  const root = mkdtempSync(join(tmpdir(), 'dmr-source-identity-'));
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  try {
    git('init', '-q'); git('config', 'user.email', 'test@example.invalid'); git('config', 'user.name', 'Test');
    writeFileSync(join(root, 'tracked'), 'original\n'); git('add', 'tracked'); git('commit', '-qm', 'baseline');
    const head = git('rev-parse', 'HEAD');
    assert.equal(checkEvidenceSource(root, head).sourceRevision, head);
    assert.throws(() => checkEvidenceSource(root, '0'.repeat(40)), /mismatch/);
    const archive = join(root, 'archive'); mkdirSync(archive);
    assert.equal(git('-C', archive, 'rev-parse', 'HEAD'), head); // original false attribution
    assert.throws(() => checkEvidenceSource(archive, head), /not the checkout root/);
    rmSync(archive, { recursive: true });
    writeFileSync(join(root, 'tracked'), 'overlay\n');
    assert.equal(git('rev-parse', 'HEAD'), head); // HEAD alone misses the change
    assert.throws(() => checkEvidenceSource(root, head), /dirty/);
    git('checkout', '--', 'tracked');
    writeFileSync(join(root, 'untracked'), 'extra');
    assert.throws(() => checkEvidenceSource(root, head), /untracked/);
    assert.throws(() => checkEvidenceSource(root, 'abc'), /full 40-character/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
