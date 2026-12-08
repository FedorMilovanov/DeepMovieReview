import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
const ref = '34daf42a174e0e5bccaf9e90be41262a026207b6';
const read = p => execFileSync('git', ['show', `${ref}:${p}`], { encoding: 'utf8' });
const source = read('src/components/film-article/article-view.tsx');
const start = source.indexOf('const trumanStillPlacement:');
const end = source.indexOf('function ArticleReadingBlock(', start);
assert.ok(start >= 0 && end > start);
const js = stripTypeScriptTypes(source.slice(start, end));
const run = vm.runInNewContext(`${js}; readingBlocks`, {}, { timeout: 1000 });
const section = { blocks: [
  { kind: 'paragraph', id: 'truman-article-machine-rain', text: 'Own film paragraph' },
  { kind: 'timeline', id: 'own-timeline', items: [{ id: 'truman-article-anchor-rain', still: { src: '/own-film.jpg' } }] },
] };
const output = JSON.parse(JSON.stringify(run(section)));
assert.equal(output.length, 3);
assert.equal(output[1].id, 'truman-article-machine-rain-frames');
assert.equal(output[1].items[0].still.src, '/own-film.jpg');
assert.equal(output[2].items.length, 0);
const diagramGuard = source.match(/\{props\.block\.id === "truman-article-method-3" \? <OpeningKnowledgeDiagram \/> : null\}/)?.[0];
assert.ok(diagramGuard, 'Review changed diagram condition rather than silently trusting old witness');
const integrity = read('src/lib/film-package-integrity.ts');
assert.equal((integrity.match(/measuredValues: options\.articleMeasuredValues,/g) ?? []).length, 2);
const registry = read('src/data/film-registry.ts');
assert.match(registry, /slug === "the-truman-show" \? trumanMeasurementMetadata\(ref\) : undefined/);
assert.match(registry, /articleMeasuredValues: trumanMeasuredDigitStrings/);
console.log(JSON.stringify({ ref, exactReadingBlocksSyntheticExecution: { movedWithoutFilmOwnership: true, ownStillBytesReferencePreserved: true, output }, diagramGuard,
  globalMeasuredValuesCallSites: 2, limits: 'Exact pure placement function on synthetic section plus static call-site assertions. No SSR, noJS, spoiler, focus, validator runtime or actual foreign image disclosure proof.' }, null, 2));
