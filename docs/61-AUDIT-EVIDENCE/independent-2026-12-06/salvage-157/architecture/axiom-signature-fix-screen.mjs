import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
const dir = process.argv[2];
const read = p => readFileSync(`${dir}/${p}.ts`, 'utf8');
const evaluate = (s, expr) => vm.runInNewContext(stripTypeScriptTypes(s).replace(/export /g, '') + `; (${expr})`, {}, { timeout: 1000 });
const review = evaluate(read('evidence-review'), 'reviewBasis');
const confidence = evaluate(read('evidence-reliability'), 'deriveConfidence');
const source = read('evidence-audit');
const start = source.indexOf('const PICTURE_MATERIALS =');
const end = source.indexOf('export function formatEvidenceAudit(', start);
assert.ok(start >= 0 && end > start);
const audit = evaluate(source.slice(start, end), 'auditEvidenceBasis');
const cases = [];
for (const [name, signature, expectedGrade, malformed] of [
  ['unsigned', {}, 'MEDIUM', false],
  ['valid', { reviewedBy: ' Synthetic reviewer ', reviewedAt: '2026-12-06' }, 'HIGH', false],
  ['partial', { reviewedBy: 'Synthetic reviewer' }, 'MEDIUM', false],
  ['blank', { reviewedBy: '   ', reviewedAt: '' }, 'MEDIUM', false],
  ['impossible', { reviewedBy: 'Synthetic reviewer', reviewedAt: '2026-02-30' }, 'HIGH', true],
  ['before-observation', { reviewedBy: 'Synthetic reviewer', reviewedAt: '2026-12-01', observedAt: '2026-12-06' }, 'HIGH', true],
]) {
  const basis = review({ status: 'VISUAL_CONFIRMED', frames: [{ frameTimeSeconds: 10 }], ...signature }, 10);
  const findings = Array.from(audit([{ id: 'synthetic', timestampSeconds: 10, basis }]));
  assert.equal(basis.reviewedBy, signature.reviewedBy?.trim() || undefined);
  assert.equal(basis.reviewedAt, signature.reviewedAt || undefined);
  assert.equal(basis.observedAt, signature.observedAt);
  assert.equal(confidence(basis), expectedGrade);
  assert.equal(findings.some(f => f.code === 'signature-malformed'), malformed);
  if (!malformed) assert.equal(findings.length, 0);
  cases.push({ name, basis, confidence: confidence(basis), findings });
}
console.log(JSON.stringify({ donor: process.argv[3] ?? 'eb76b7f73f157cb48c3f082929e28e45592187ab', cases,
  decision: 'Prior positive-signature loss reproduced at 44cc is fixed for these cases; invalid dates now reach auditor. HIGH alone remains non-acceptance: audit must run.',
  limits: 'Exact pure-function composition via TS stripping/export removal, synthetic entries, no full ledger/registry/UI/build/hosted acceptance.' }, null, 2));
