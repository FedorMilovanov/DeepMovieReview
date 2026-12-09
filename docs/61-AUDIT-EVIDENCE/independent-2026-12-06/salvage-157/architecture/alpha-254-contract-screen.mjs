import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const beforeRef = '1cac012b6bd7633626d1e788dd6318a3a4cc57f5';
const afterRef = '028b84a1e767afef3801af060cf0a6187a0fbeba';
const cwd = mkdtempSync(join(tmpdir(), 'dmr-alpha-contract-'));
try {
  const modules = [];
  for (const [index, ref] of [beforeRef, afterRef].entries()) {
    const source = execFileSync('git', ['show', `${ref}:scripts/lib/contrast-pixels.mjs`], { encoding: 'utf8' });
    const path = join(cwd, `exact-${index}.mjs`);
    writeFileSync(path, source);
    modules.push(await import(pathToFileURL(path).href));
  }
  const [before, after] = modules;
  const rect = { x: 0, y: 0, width: 1, height: 1 };
  const foreground = [110, 120, 122, 1];
  const image = alpha => ({ width: 1, height: 1, data: Uint8Array.from([255, 255, 255, alpha]) });
  assert.throws(() => before.rectangleContrast(image(254), rect, foreground), /opaque/);
  assert.throws(() => after.rectangleContrast(image(253), rect, foreground), /opaque/);
  const opaque = after.rectangleContrast(image(255), rect, foreground);
  const accepted = after.rectangleContrast(image(254), rect, foreground);
  assert.equal(accepted.minimum, opaque.minimum);
  // PNG alpha is coverage / 255. Straight-alpha white over black = 254 RGB.
  const overBlack = [0, 1, 2].map(() => 255 * (254 / 255) + 0 * (1 - 254 / 255));
  const backingRatio = after.contrast(foreground, overBlack);
  assert.ok(accepted.minimum >= 4.5);
  assert.ok(backingRatio < 4.5);
  console.log(JSON.stringify({ beforeRef, afterRef, foreground, imageRGBA: [255, 255, 255, 254],
    threshold: 4.5, reportedMinimum: accepted.minimum, validBlackBacking: { compositeRGB: overBlack, ratio: backingRatio },
    controls: { beforeRejects254: true, afterRejects253: true, opaque255SameReportedValue: true },
    finding: 'Accepting alpha 254 while ignoring alpha is not a conservative lower contrast bound for unknown backing',
    limits: 'Exact unmodified module execution, synthetic 1px image object. Not actual PNG decoding, browser capture, production color defect, or proof of the origin of WebKit alpha254. No alternative implementation delivered; SPECTRUM owns contrast contract.' }, null, 2));
} finally { rmSync(cwd, { recursive: true, force: true }); }
