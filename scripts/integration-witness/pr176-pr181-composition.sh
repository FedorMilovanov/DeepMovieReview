#!/usr/bin/env bash
# Local, disposable partial-composition check, not a merge or CI replacement.
# Needs Node 24/npm 11 and local git objects for the exact base/heads below.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
base=c54249a5d365587992cf62007021a0d0a901b52e
p176=bcb3450f76b2090bbb3bdb368aaa13302996d4b3
p181=a9fa72fef13bc20258841b2307a9e2fc0c856f7c
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]] || { echo 'Node 24 required' >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git clone -q --shared --no-checkout "$repo" "$work/tree"
git -C "$work/tree" fetch -q "$repo" "$p176"
git -C "$work/tree" checkout -q --detach FETCH_HEAD
git -C "$repo" diff "$base" "$p181" -- scripts/assert-static-indexing-routes.mjs src/app/layout.tsx src/app/methodology/page.tsx src/app/page.tsx src/app/robots.ts src/app/sitemap.ts tests/static-indexing-routes.test.mjs > "$work/overlay.patch"
patch -p1 --dry-run --directory="$work/tree" < "$work/overlay.patch"
patch -p1 --directory="$work/tree" < "$work/overlay.patch"
cd "$work/tree"
node --input-type=module <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs'; import assert from 'node:assert/strict';
const file='package.json', p=JSON.parse(readFileSync(file,'utf8'));
const test='tests/static-preview-assertion.test.mjs';
assert.equal(p.scripts.test.split(test).length,2);
assert.ok(!p.scripts.test.includes('tests/static-indexing-routes.test.mjs'));
p.scripts.test=p.scripts.test.replace(test,`${test} tests/static-indexing-routes.test.mjs`);
assert.equal(p.scripts.build,'node scripts/assert-static-preview-routes.mjs && next build');
p.scripts.build=p.scripts.build.replace(' && next build',' && node scripts/assert-static-indexing-routes.mjs && next build');
writeFileSync(file,JSON.stringify(p,null,2)+'\n');
NODE
npm ci --no-audit --no-fund
node --test tests/test-inventory.test.mjs tests/product-tree-boundary.test.mjs tests/static-indexing-routes.test.mjs
node scripts/run-regression-tests.mjs
DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=false DMR_SITE_URL=https://deepwaters.example.test npm run build
