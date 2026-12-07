// Synthetic mutation controls against the exact revision's real receipt decoder.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = resolve(process.env.EVIDENCE_DIR), revision = process.env.EVIDENCE_REVISION;
const { decodeEvidence } = await import(pathToFileURL(resolve(process.env.EVIDENCE_MODULE)));
const original = JSON.parse(readFileSync(join(dir, 'gesture-check.json'), 'utf8'));
const chunks = JSON.parse(readFileSync(join(dir, 'gesture-chunks.json'), 'utf8'));
const actual = decodeEvidence(original, chunks, revision);
const results = [{ name: 'unaltered', accepted: true, revision: actual.payload.summary.revision }];
for (const name of ['wrong-head', 'wrong-publisher', 'missing-chunk', 'duplicate-chunk', 'wrong-chunk-title', 'corrupt-base64', 'wrong-digest']) {
  const check = structuredClone(original), rows = structuredClone(chunks);
  if (name === 'wrong-head') check.head_sha = '0'.repeat(40);
  if (name === 'wrong-publisher') check.app.slug = 'other-app';
  if (name === 'missing-chunk') rows.pop();
  if (name === 'duplicate-chunk') rows.push(structuredClone(rows[0]));
  if (name === 'wrong-chunk-title') rows[0].title = 'chunk-9999';
  if (name === 'corrupt-base64') rows[0].message = '!' + rows[0].message.slice(1);
  if (name === 'wrong-digest') { const m = JSON.parse(check.output.summary); m.sha256 = '0'.repeat(64); check.output.summary = JSON.stringify(m); }
  let error = null;
  try { decodeEvidence(check, rows, revision); } catch (e) { error = e.message.split('\n')[0]; }
  assert.ok(error, `${name} should be rejected`);
  results.push({ name, accepted: false, error });
}
writeFileSync(join(dir, 'decoder-negative-controls.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
