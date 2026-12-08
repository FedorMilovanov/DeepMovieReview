import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
const ref = '85959ef62961147756540c9d1a037d14485e2c35';
const read = p => execFileSync('git', ['show', `${ref}:src/lib/${p}.ts`], { encoding: 'utf8' });
const reliability = stripTypeScriptTypes(read('evidence-reliability')).replace(/export /g, '');
const derive = vm.runInNewContext(`${reliability}; deriveConfidence`, {}, { timeout: 1000 });
const basis = { material: 'frames', outcome: 'seen', observations: 1 };
const unsigned = derive({ ...basis, unrecorded: ['reviewer', 'date'] });
const omitted = derive(basis);
const empty = derive({ ...basis, unrecorded: [] });
assert.equal(unsigned, 'MEDIUM'); assert.equal(omitted, 'MEDIUM'); assert.equal(empty, 'HIGH');
const source = read('film-article-integrity');
const start = source.indexOf('export function checkCorrectionRow(');
const end = source.indexOf('\nfunction checkBlock(', start);
assert.ok(start >= 0 && end > start);
const rowCode = stripTypeScriptTypes(source.slice(start, end)).replace('export ', '');
// Only helper fixtures: valid required text/level, no refs and no measurement.
// No claim that this substitutes for the full article validator or dataset.
const check = vm.runInNewContext(`${rowCode}; checkCorrectionRow`, {
  isBlank: s => typeof s !== 'string' || !s.trim(),
  checkContentLevel: level => assert.equal(level, 'NONE'),
  duplicates: refs => { assert.equal(refs.length, 0); return []; },
}, { timeout: 1000 });
const row = { commonClaim: 'Claim', onScreen: 'Во всей версии такого звука нет', contentSpoilerLevel: 'NONE', absentFromMaster: true };
const rows = [];
for (const absenceBasis of [undefined, 'frame-sweep', 'running-time', 'not-a-real-basis']) {
  const errors = [];
  check({ ...row, ...(absenceBasis ? { absenceBasis } : {}) }, 'fixture', 'NONE', { evidenceById: new Map() }, errors);
  rows.push({ absenceBasis: absenceBasis ?? null, errors: Array.from(errors) });
  assert.equal(errors.length > 0, absenceBasis === undefined);
}
console.log(JSON.stringify({ ref, confidence: { unsigned, omitted, empty }, absenceRows: rows,
  limits: 'Exact reliability functions; exact correction function with explicit required-text/level helper fixtures. Synthetic boundary witness, not full article validation, old-data migration, browser or production failure.' }, null, 2));
