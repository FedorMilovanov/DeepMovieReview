#!/usr/bin/env bash
# Static-guard part of the #181 control; full Next HTTP A/B is documented separately.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
head=55cbca19c78d85fada7c22aa5e05d3ade8bf2b63
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git -C "$repo" archive "$head" | tar -x -C "$work"
cd "$work"
node scripts/assert-static-indexing-routes.mjs
node --test tests/static-indexing-routes.test.mjs > baseline.log
grep -q '# pass 13' baseline.log
node --input-type=module <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file='src/app/methodology/page.tsx';
const old='export const dynamic = "force-dynamic";';
const source=readFileSync(file,'utf8');
assert.equal(source.split(old).length,2);
writeFileSync(file,source.replace(old,'export const dynamic = "force-static";'));
NODE
node scripts/assert-static-indexing-routes.mjs
node --test tests/static-indexing-routes.test.mjs > mutant.log
grep -q '# pass 13' mutant.log
echo 'OBSERVED: guard and its 13 tests pass despite force-static mutant.'
