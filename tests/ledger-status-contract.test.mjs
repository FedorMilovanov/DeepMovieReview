import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewBasis } from '../src/lib/evidence-review.ts';
test('unknown and inherited ledger statuses reject before observation derivation', () => {
  for (const status of ['UNREVIEWED', 'visual_confirmed', 'constructor', '__proto__', 'toString', undefined, null, { toString: () => 'VISUAL_CONFIRMED' }]) {
    for (const frames of [[], [{ frameTimeSeconds: 10 }]]) {
      assert.throws(() => reviewBasis({ status, frames }, 10), /status must name a recorded ledger result/);
    }
  }
});
test('all four recorded ledger statuses preserve distinct material and outcome', () => {
  for (const [status, material, outcome] of [
    ['VISUAL_CONFIRMED', 'frames', 'seen'], ['TRANSCRIPT_CONFIRMED', 'subtitle-track', 'subtitle'],
    ['PENDING_LOCAL_REVIEW', 'frames', 'pending'], ['CONTRADICTED', 'frames', 'refused'],
  ]) {
    const basis = reviewBasis({ status, frames: [{ frameTimeSeconds: 10 }] }, 10);
    assert.equal(basis.material, material); assert.equal(basis.outcome, outcome);
    assert.equal(reviewBasis({ status, frames: [] }, 10), undefined);
  }
  assert.equal(reviewBasis(undefined), undefined);
});
test('valid ledger basis retains unsigned metadata rather than inventing a signature', () => {
  const basis = reviewBasis({ status: 'VISUAL_CONFIRMED', frames: [{ frameTimeSeconds: 10 }] }, 10);
  assert.deepEqual(basis.unrecorded, ['reviewer', 'date']);
});
