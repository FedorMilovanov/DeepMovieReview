// Run from the scratch main archive: node /path/to/this-file.mjs baseline|patched.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const mode = process.argv[2];
assert.ok(mode === 'baseline' || mode === 'patched');
const dir = mkdtempSync(join(tmpdir(), 'evidence-control-'));
try {
  const bytes = Buffer.from('independent synthetic PNG bytes');
  writeFileSync(join(dir, 'webkit-390-3.png'), bytes);
  writeFileSync(join(dir, 'webkit-390-3-page.json'), JSON.stringify({ violations: [], incomplete: [] }));
  const scenarios = [
    ['/films/the-truman-show?spoilers=full', 390, mode === 'patched' ? 1 : 0],
    ['/films/the-truman-show/article?spoilers=full', 390, 1],
    ['/films/the-truman-show?spoilers=ENDING', 390, 0],
    ['/films/the-truman-show?spoilers=full', 1440, 0],
  ];
  for (const [route, width, expected] of scenarios) {
    writeFileSync(join(dir, 'summary.json'), JSON.stringify({ revision: 'a'.repeat(40), failures: [],
      results: [{ browser: 'webkit', width, route, state: 'page', file: 'webkit-390-3-page.json' }] }));
    const output = JSON.parse(execFileSync(process.execPath, ['scripts/publish-a11y-evidence.mjs', dir, 'contrast-webkit'],
      { env: { ...process.env, GITHUB_ACTIONS: 'false' } }));
    const payload = JSON.parse(gunzipSync(Buffer.from(output.chunks.join(''), 'base64')));
    assert.equal(payload.screenshots.length, expected, `${mode}: ${route} ${width}`);
    for (const image of payload.screenshots) {
      assert.deepEqual(Buffer.from(image.data, 'base64'), bytes);
      assert.equal(image.sha256, createHash('sha256').update(bytes).digest('hex'));
    }
    console.log(mode, route, width, 'screenshots', payload.screenshots.length);
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
