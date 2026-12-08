import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
const ref = 'f7c6c17009f64895dc80a96bf1b769ce8936a17f';
const read = p => execFileSync('git', ['show', `${ref}:${p}`], { encoding: 'utf8' });
const source = read('src/components/film-article/article-view.tsx');
const a = source.indexOf('const trumanStillPlacement:');
const b = source.indexOf('// Block ids are local to one film package:', a);
assert.ok(a >= 0 && b > a);
const run = vm.runInNewContext(stripTypeScriptTypes(source.slice(a,b)) + '; readingBlocks', {}, { timeout: 1000 });
const rows = [];
for (const slug of ['the-truman-show', 'other-film']) {
  const section = { blocks: [
    { kind: 'paragraph', id: 'truman-article-machine-rain', text: 'Own text' },
    { kind: 'timeline', id: 'own-timeline', items: [{ id: 'truman-article-anchor-rain', still: { src: `/${slug}.jpg` } }] },
  ] };
  const snapshot = JSON.stringify(section);
  const result = JSON.parse(JSON.stringify(run(section, slug)));
  assert.equal(JSON.stringify(section), snapshot);
  assert.equal(result.length, slug === 'the-truman-show' ? 3 : 2);
  const ownStill = result.flatMap(block => block.items ?? [])[0].still.src;
  assert.equal(ownStill, `/${slug}.jpg`);
  rows.push({ slug, result });
}
const registry = read('src/data/film-registry.ts');
const valuesCode = registry.match(/^  articleMeasuredValues: (.*),$/m)?.[1];
const resolverCode = registry.match(/^  resolveArticleMeasurement: (.*),$/m)?.[1];
assert.ok(valuesCode && resolverCode);
const digits = ['1019'];
const context = { trumanMeasuredDigitStrings: digits, trumanMeasurementMetadata: ref => ({ ref, dataset: 'truman' }) };
const values = vm.runInNewContext(`(${valuesCode})`, context, { timeout: 1000 });
const resolver = vm.runInNewContext(`(${resolverCode})`, context, { timeout: 1000 });
assert.equal(values('the-truman-show'), digits);
assert.equal(resolver('test-ref', 'the-truman-show').dataset, 'truman');
for (const slug of ['other-film', 'constructor', '']) {
  assert.equal(values(slug), undefined);
  assert.equal(resolver('test-ref', slug), undefined);
}
const integrity = read('src/lib/film-package-integrity.ts');
assert.equal((integrity.match(/measuredValues: options\.articleMeasuredValues\?\.\(filmPackage\.film\.slug\)/g) ?? []).length, 2);
assert.match(source, /props\.block\.id === "truman-article-method-3" && props\.filmSlug === "the-truman-show"/);
console.log(JSON.stringify({ ref, rows, perSlugCallbacks: 'Truman paired dataset, other/unknown slugs unresolved; both validation call sites scoped', diagram: 'explicit slug guard confirmed in source only', limits: 'Exact placement function + exact registry callback execution with injected dataset stub. Not full film validation, SSR/noJS/spoiler/focus, renderer screenshot or complete data-driven placement architecture.' }, null, 2));
