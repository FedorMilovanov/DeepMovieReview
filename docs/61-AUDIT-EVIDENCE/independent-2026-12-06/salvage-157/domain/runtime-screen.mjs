// Exact immutable helper imports; no product edit, transpiler or dependency mock.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const refs = { candidate: '34daf42a174e0e5bccaf9e90be41262a026207b6', source: '577108c2418ad8088df4cb356b8bd130f9d48e6c' };
const dir = mkdtempSync(join(tmpdir(), 'dmr-domain-'));
const output = {};
try {
  for (const [name, ref] of Object.entries(refs)) {
    const load = async file => {
      const path = join(dir, `${name}-${file}.ts`);
      writeFileSync(path, execFileSync('git', ['show', `${ref}:src/lib/${file}.ts`]));
      return import(pathToFileURL(path).href);
    };
    const review = await load('evidence-review');
    const labels = await load('presentation-labels');
    const spoilers = await load('spoilers');
    const unsigned = review.tallyReviewBasis([{ basis: { material: 'frames', outcome: 'seen', unrecorded: ['reviewer'] } }]);
    assert.equal(unsigned.seen, 1);
    assert.equal(unsigned.unsigned, name === 'candidate' ? 1 : undefined);
    const hasAltHelper = typeof labels.accessibleImageAlt === 'function';
    assert.equal(hasAltHelper, name === 'candidate');
    if (hasAltHelper) {
      const alt = labels.accessibleImageAlt('Море');
      assert.match(alt, /не кадр/);
      assert.equal(labels.accessibleImageAlt(alt), alt);
      assert.equal(labels.accessibleImageAlt('Кадр', 'film-frame'), 'Кадр');
    }
    const levels = ['NONE', 'MINOR', 'MAJOR', 'ENDING', 'FULL'];
    let reveals = 0;
    for (let i = 0; i < levels.length; i++) for (let j = 0; j < levels.length; j++) {
      assert.equal(spoilers.canRevealSpoiler(levels[i], levels[j]), i >= j);
      reveals++;
    }
    if (name === 'source') {
      for (let i = 0; i < levels.length; i++) assert.equal(spoilers.nextSpoilerLevel(levels[i]), levels[Math.min(i + 1, 4)]);
    }
    output[name] = { ref, seen: unsigned.seen, unsigned: unsigned.unsigned ?? null, hasAccessibleAltHelper: hasAltHelper,
      revealCombinationsPassed: reveals, hasReaderLevelNames: typeof spoilers.spoilerLevelName === 'function',
      hasUnusedNextLevelHelper: typeof spoilers.nextSpoilerLevel === 'function' };
  }
  console.log(JSON.stringify({ results: output, limits: 'Real pure-helper runtime screen only. No browser, product transfer, AT or independent acceptance.' }, null, 2));
} finally { rmSync(dir, { recursive: true, force: true }); }
