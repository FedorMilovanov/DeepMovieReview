#!/usr/bin/env bash
# Static guard controls on revised #181; production build/HTTP observations are in docs.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
head=49a5b3377f369182646df068d538d6597bde2118
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git -C "$repo" archive "$head" | tar -x -C "$work"
cd "$work"
node --test tests/static-indexing-routes.test.mjs > baseline.log
grep -q '# pass 15' baseline.log
node --input-type=module <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs'; import assert from 'node:assert/strict';
const file='src/app/methodology/page.tsx', old='export const dynamic = "force-dynamic";';
const s=readFileSync(file,'utf8'); assert.equal(s.split(old).length,2);
writeFileSync(file,s.replace(old,'export const dynamic = "force-static";'));
NODE
if node scripts/assert-static-indexing-routes.mjs > forced.log 2>&1; then
  echo 'FAIL: force-static unexpectedly accepted' >&2; exit 1
fi
grep -q '/methodology' forced.log
echo 'PASS: revised indexing guard rejects the old force-static mutant.'
node --input-type=module <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs'; import assert from 'node:assert/strict';
const file='src/app/methodology/page.tsx', old='export const dynamic = "force-static";', imp='from "@/lib/site-indexing"';
const s=readFileSync(file,'utf8'); assert.equal(s.split(old).length,2); assert.equal(s.split(imp).length,2);
writeFileSync(file,s.replace(old,'').replace(imp,"from '@/lib/site-indexing'"));
NODE
node scripts/assert-static-preview-routes.mjs
node scripts/assert-static-indexing-routes.mjs
node --test tests/static-indexing-routes.test.mjs > auto.log
grep -q '# pass 15' auto.log
echo 'OBSERVED: both guards and 15 tests pass with auto-static plus single-quoted import.'
