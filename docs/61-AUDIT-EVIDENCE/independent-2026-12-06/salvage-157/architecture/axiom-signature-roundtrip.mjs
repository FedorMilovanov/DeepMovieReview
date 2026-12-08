import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
const ref = '44ccf122eebeb90002c3cf9b20eac0c54b46c03c';
const read = p => execFileSync('git', ['show', `${ref}:src/lib/${p}.ts`], { encoding: 'utf8' });
const evaluate = (source, expression) => vm.runInNewContext(stripTypeScriptTypes(source).replace(/export /g, '') + `; (${expression})`, {}, { timeout: 1000 });
const review = evaluate(read('evidence-review'), 'reviewBasis');
const confidence = evaluate(read('evidence-reliability'), 'deriveConfidence');
const source = read('evidence-audit');
const start = source.indexOf('const PICTURE_MATERIALS =');
const end = source.indexOf('export function formatEvidenceAudit(', start);
assert.ok(start >= 0 && end > start);
const audit = evaluate(source.slice(start, end), 'auditEvidenceBasis');
const cases = [];
for (const [name, signature] of [
  ['unsigned', {}],
  ['valid-signed', { reviewedBy: 'Synthetic reviewer', reviewedAt: '2026-12-01' }],
  ['invalid-calendar', { reviewedBy: 'Synthetic reviewer', reviewedAt: '2026-02-30' }],
]) {
  const entry = { status: 'VISUAL_CONFIRMED', frames: [{ frameTimeSeconds: 10 }], ...signature };
  const derived = review(entry, 10);
  const findings = Array.from(audit([{ id: 'synthetic', timestampSeconds: 10, basis: derived }]));
  cases.push({ name, input: entry, derived, confidence: confidence(derived), findings });
  assert.equal(findings.length, 0);
  assert.equal(derived.reviewedBy, undefined);
  assert.equal(derived.reviewedAt, undefined);
  assert.equal(confidence(derived), name === 'unsigned' ? 'MEDIUM' : 'HIGH');
}
const directMalformed = Array.from(audit([{ id: 'direct-control', timestampSeconds: 10,
  basis: { material: 'frames', outcome: 'seen', observations: 1, unrecorded: [], reviewedBy: 'Synthetic reviewer', reviewedAt: '2026-02-30' } }]));
assert.ok(directMalformed.some(f => f.code === 'signature-malformed'));
console.log(JSON.stringify({ ref, cases, directMalformed, limits: 'Exact pure function composition, audit excerpt includes its real helpers, no mocks or source rewrites beyond TS stripping/export removal. Synthetic input, not actual ledger data, full registry validation, UI or product acceptance.' }, null, 2));
