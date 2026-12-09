#!/usr/bin/env node
// Synthetic one-pixel evidence only: this does not measure any real page.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const oldHead = '1cac012b6bd7633626d1e788dd6318a3a4cc57f5';
const newHead = '028b84a1e767afef3801af060cf0a6187a0fbeba';
const path = 'scripts/lib/contrast-pixels.mjs';
const dir = mkdtempSync(join(tmpdir(), 'dmr-alpha-'));
try {
  for (const [name, revision] of [['old', oldHead], ['new', newHead]]) {
    writeFileSync(join(dir, `${name}.mjs`), execFileSync('git', ['show', `${revision}:${path}`]));
  }
  const old = await import(pathToFileURL(join(dir, 'old.mjs')));
  const now = await import(pathToFileURL(join(dir, 'new.mjs')));
  const rectangle = { x: 0, y: 0, width: 1, height: 1 };
  const foreground = [2, 2, 2, 1];
  const image = alpha => ({ width: 1, height: 1, data: Buffer.from([117, 117, 117, alpha]) });
  assert.throws(() => old.rectangleContrast(image(254), rectangle, foreground), /opaque/);
  assert.throws(() => old.rectangleContrast(image(253), rectangle, foreground), /opaque/);
  assert.throws(() => now.rectangleContrast(image(253), rectangle, foreground), /opaque/);
  const opaqueOld = old.rectangleContrast(image(255), rectangle, foreground).minimum;
  const opaqueNew = now.rectangleContrast(image(255), rectangle, foreground).minimum;
  assert.equal(opaqueOld, opaqueNew);
  const measured = now.rectangleContrast(image(254), rectangle, foreground).minimum;
  const composited = 117 * 254 / 255; // synthetic black underlay, alpha 254/255
  const trueContrast = now.contrast(foreground, [composited, composited, composited]);
  assert.ok(measured >= 4.5, `new helper should classify it above threshold: ${measured}`);
  assert.ok(trueContrast < 4.5, `synthetic actual composition should be below threshold: ${trueContrast}`);
  console.log('PASS: old alpha254 rejects; both alpha253 reject; alpha255 agrees');
  console.log(`OBSERVED: new alpha254 reports ${measured}; on synthetic black underlay actual contrast ${trueContrast}`);
  console.log('Synthetic pixels only; no claim about a real WebKit capture or product accessibility.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
