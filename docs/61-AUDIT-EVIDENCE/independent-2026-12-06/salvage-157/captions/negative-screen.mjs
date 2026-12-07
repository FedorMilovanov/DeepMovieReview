// Run ONLY on a disposable, patched archive: node negative-screen.mjs ROOT BEFORE_JSON OUT_DIR
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const [rootArg,beforeArg,outArg]=process.argv.slice(2);
assert.ok(rootArg && beforeArg && outArg);
const root=resolve(rootArg), before=resolve(beforeArg), out=resolve(outArg), tools=dirname(fileURLToPath(import.meta.url));
assert.notEqual(root,process.cwd()); assert.equal(existsSync(join(root,'.git')),false,'use disposable archive, not a checkout');
mkdirSync(out,{recursive:true});
const rows=[];
for(const [name,path,old,replacement,reason] of [
 ['unchanged-baseline',null,null,null,'regular expression'],
 ['lost-accessible-alt','src/components/film-article/article-view.tsx','alt={accessibleImageAlt(view.alt)}','alt=""','regular expression'],
 ['lost-still-credit','src/components/film-study/scene-study.tsx','{beat.still.credit}','','no unrelated markup/media/credit/link/identity change allowed'],
]) {
 let saved;
 try {
  let actual=before;
  if(path) {
   const file=join(root,path); saved=readFileSync(file);const text=saved.toString();assert.ok(text.includes(old));
   writeFileSync(file,text.replace(old,replacement));actual=join(out,name+'.json');
   const render=spawnSync(process.execPath,[join(tools,'render-screen.mjs'),root,actual],{encoding:'utf8'});
   assert.equal(render.status,0,render.stderr);
  }
  const check=spawnSync(process.execPath,[join(tools,'compare-screen.mjs'),before,actual,join(out,name+'-comparison.json')],{encoding:'utf8'});
  assert.equal(check.status,1);assert.match(check.stderr,/ERR_ASSERTION/);assert.ok(check.stderr.includes(reason));
  rows.push({control:name,exitCode:check.status,detected:true,reason,method:path?'real compiled component mutation':'real baseline without approved removal'});
 } finally { if(saved)writeFileSync(join(root,path),saved); }
}
writeFileSync(join(out,'negative-controls.json'),JSON.stringify(rows,null,2)+'\n');
console.log('PASS: all three negative controls fail for the intended assertion; archive sources restored');
