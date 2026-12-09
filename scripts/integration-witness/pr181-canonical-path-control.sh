#!/usr/bin/env bash
# Exact PR #181 source: real-tree mutation plus isolated positive/negative fixtures.
#
# OBSOLETE FOR FIXED HEADS: this witness asserts the PRE-FIX behaviour (the guard lets a
# root canonical mismatch through). It documents heads up to `aaf9a61e`. From `b9044852`
# the guard fails that mutant, so use `pr181-canonical-root-target-control.sh` instead.
# Kept because a historical witness that silently starts passing (or failing) is worse
# than one that says what it was for.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
head=${PR181_HEAD:-29ed6356025b05c4d1b4af9c38c650b21b136e90}
case "$head" in
  b904485*|7e280d2*) echo "This head already contains the fix; run pr181-canonical-root-target-control.sh." >&2; exit 2 ;;
esac
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git -C "$repo" archive "$head" | tar -x -C "$work"
cd "$work"
node scripts/assert-static-indexing-routes.mjs > baseline.log 2>&1
grep -q 'static indexing assertion: PASS' baseline.log
node --input-type=module - <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
const file='src/app/page.tsx', text=readFileSync(file,'utf8');
if ((text.match(/canonical: "\/"/g) ?? []).length !== 1) throw Error('anchor changed');
writeFileSync(file,text.replace('canonical: "/"','canonical: "/films"'));
JS
node scripts/assert-static-indexing-routes.mjs > mutant.log 2>&1
grep -q 'static indexing assertion: PASS' mutant.log
node --test tests/static-indexing-routes.test.mjs > tests.log 2>&1
grep -Eq '^# pass [1-9][0-9]*$' tests.log
grep -q '^# fail 0$' tests.log
echo "OBSERVED: root canonical /films mutant yields guard PASS; $(grep '^# pass ' tests.log) tests."
node --input-type=module - <<'JS'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {findCanonicalMismatches} from './scripts/assert-static-indexing-routes.mjs';
function check(route, canonical, expected) {
  const root=mkdtempSync(join(tmpdir(),'canonical-fixture-'));
  try {
    const put=(path,content)=>{const f=join(root,path);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,content)};
    put('src/app/sitemap.ts',`export default function sitemap(){return [{url: \`\${origin}${route}\`}]}`);
    put(`src/app${route === '/' ? '' : route}/page.tsx`,`export const metadata = { alternates: { canonical: "${canonical}" } };`);
    const actual=findCanonicalMismatches(root).length;
    if (actual !== expected) throw Error(`${route} -> ${canonical}: ${actual}, expected ${expected}`);
    console.log(`${route} -> ${canonical}: ${actual} violations`);
  } finally { rmSync(root,{recursive:true,force:true}); }
}
check('/', '/films', 0);
check('/films/making', '/films', 0);
check('/methodology', '/films', 1);
check('/methodology', '/methodology', 0);
JS
