// node compare-screen.mjs BEFORE_JSON AFTER_JSON OUTPUT_JSON
// Full markup equality after only the three approved visible-text removals.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const [beforePath,afterPath,output]=process.argv.slice(2);
const before=JSON.parse(readFileSync(beforePath,'utf8')),after=JSON.parse(readFileSync(afterPath,'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(before.illustrations.length,13); assert.equal(before.studies.length,10);assert.equal(before.gates.length,10);
assert.deepEqual(before.gates,after.gates,'spoiler gate projections must remain unchanged');
const results=[];
for (const key of ['illustrations','studies']) {
 assert.equal(after[key].length,before[key].length);
 for(let i=0;i<before[key].length;i++) {
  const {html:old,...meta}=before[key][i],{html:actual,...nextMeta}=after[key][i];
  assert.deepEqual(meta,nextMeta,'source captions, identities and still selection are not deleted');
  assert.ok(old.includes('<img ') && actual.includes('<img '),'each real fixture must render its image');
  let expected;
  if(key==='illustrations') {
   assert.match(old,/<figcaption>Авторская иллюстрация · /);
   expected=old.replace(/<figcaption>Авторская иллюстрация · [\s\S]*?<\/figcaption>/,'');
   assert.doesNotMatch(actual,/<figcaption>/);
   assert.match(actual,/alt="[^"]*(?:не кадр|не является кадром)/i);
  } else if(meta.hasStill) {
   assert.match(old,/<span>Кадр фильма · /);
   expected=old.replace('<span>Кадр фильма · ','<span>');
  } else {
   assert.ok(old.includes('<span>Авторская иллюстрация · не кадр фильма</span>'));
   expected=old.replace('<span>Авторская иллюстрация · не кадр фильма</span>','');
   assert.match(actual,/alt="[^"]*(?:не кадр|не является кадром)/i);
  }
  assert.equal(actual,expected,'no unrelated markup/media/credit/link/identity change allowed');
  results.push({kind:key,...meta,beforeSha256:hash(old),afterSha256:hash(actual),onlyApprovedRemoval:true,
    imageTags:actual.match(/<img\b[^>]*>/g)});
 }
}
assert.ok(before.studies.some(s=>s.hasStill)&&before.studies.some(s=>!s.hasStill),'both rights-controlled media branches exercised');
writeFileSync(output,JSON.stringify({kind:'real-component-SSR-not-browser-visual-acceptance',results,gates:after.gates},null,2)+'\n');
console.log('PASS: 13 illustration renders, 10 study states and 10 spoiler projections; only approved removals');
