// Boundaries of the existing Checks evidence transport: corruption after a
// receipt is created differs from an incorrect observation before publication.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { planEvidence } from '../scripts/lib/evidence-publisher.mjs';
import { decodeEvidence } from '../scripts/lib/evidence-transfer.mjs';

const revision = 'a'.repeat(40);
const image = Buffer.from('captured image bytes');
const sha256 = value => createHash('sha256').update(value).digest('hex');
function envelope(payload) {
  const bytes = gzipSync(Buffer.from(JSON.stringify(payload)));
  const { manifest, chunks } = planEvidence(bytes, revision);
  return {
    check: { id: 1, app: { slug: 'github-actions' }, name: 'Accessibility evidence (contrast-chromium)',
      head_sha: revision, status: 'completed', conclusion: 'success', output: { summary: JSON.stringify(manifest) } },
    rows: chunks.map((message, i) => ({ title: `chunk-${String(i + 1).padStart(4, '0')}`, message }))
  };
}
function payload(bytes = image) {
  return { summary: { revision, results: [], failures: [] }, scans: [],
    screenshots: [{ sha256: sha256(bytes), data: bytes.toString('base64') }] };
}
test('existing transport accepts the captured receipt and rejects altered bytes after publication', () => {
  const { check, rows } = envelope(payload());
  assert.deepEqual(decodeEvidence(check, rows, revision).payload, payload());
  const altered = structuredClone(rows);
  const old = altered[0].message;
  altered[0].message = (old[0] === 'A' ? 'B' : 'A') + old.slice(1);
  assert.throws(() => decodeEvidence(check, altered, revision), /SHA256 mismatch|base64|Compressed size/);
  assert.throws(() => decodeEvidence(check, rows, 'b'.repeat(40)), /Unexpected check head|Unexpected evidence revision/);
});
test('a substituted image BEFORE publication becomes a self-consistent receipt', () => {
  const original = payload();
  const substituted = payload(Buffer.from('substituted image bytes'));
  const { check, rows } = envelope(substituted);
  const decoded = decodeEvidence(check, rows, revision).payload;
  assert.notEqual(decoded.screenshots[0].sha256, original.screenshots[0].sha256);
  assert.equal(decoded.screenshots[0].data, substituted.screenshots[0].data);
  // Transport verified losslessness, not who captured the original image.
});
test('a self-consistent but internally mismatched image is not rejected by existing decoder', () => {
  const bad = payload();
  bad.screenshots[0].data = Buffer.from('other').toString('base64');
  const { check, rows } = envelope(bad);
  const decoded = decodeEvidence(check, rows, revision).payload;
  assert.notEqual(sha256(Buffer.from(decoded.screenshots[0].data, 'base64')), decoded.screenshots[0].sha256);
});
