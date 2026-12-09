#!/usr/bin/env bash
# Disposable D5 v2 counterexample; see d5-runner-counterexample audit.
set -euo pipefail
repo="$(git rev-parse --show-toplevel)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
base=1cac012b6bd7633626d1e788dd6318a3a4cc57f5
donor=4a4ad46f2d3afb53916785c433a5a5135e5cc18d
git -C "$repo" archive "$base" | tar -x -C "$tmp"
git -C "$repo" show "$donor:docs/123-AXIOM/D5-nopkg.patch" > "$tmp/d5.patch"
cd "$tmp"
printf '%s  %s\n' '3ce600964c2df7050efc83fe8629a1ac9ce00c089a64e2a131b540864bae326d' d5.patch | sha256sum -c -
git apply --check d5.patch && git apply d5.patch
npx --yes --package=node@24 --package=npm@11 -c 'npm ci'
run24() { npx --yes --package=node@24 --package=npm@11 -c "$1"; }
run24 'node node_modules/@typescript/native/bin/tsc -p tsconfig.tests.json'
run24 'node --require ./scripts/test-path-alias.cjs --test .test-build/tests/preview-api-surface-coverage.test.js .test-build/tests/preview-cover-reel-gate.test.js'
mkdir -p src/app/api/rogue-preview
cat > src/app/api/rogue-preview/route.ts <<'TS'
import { getDraftCoverReelEntries } from '@/data/cover-reel';
export async function GET() { return Response.json({ entries: getDraftCoverReelEntries() }); }
TS
set +e
run24 'node --require ./scripts/test-path-alias.cjs --test .test-build/tests/preview-api-surface-coverage.test.js' > direct.log 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then echo 'Expected direct marker to fail' >&2; exit 1; fi
grep -q 'rogue-preview-gate.test.ts does not exist' direct.log
echo 'PASS: direct rogue handler detected'
cat > src/app/api/rogue-preview/helper.ts <<'TS'
import { getDraftCoverReelEntries } from '@/data/cover-reel';
export function collect() { return getDraftCoverReelEntries(); }
TS
cat > src/app/api/rogue-preview/route.ts <<'TS'
import { collect } from './helper';
export async function GET() { return Response.json({ entries: collect() }); }
TS
cat > tests/synthetic-d5v2-route.test.ts <<'TS'
import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../src/app/api/rogue-preview/route';
test('synthetic ungated route returns a draft with preview off', async () => {
  (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
  delete process.env.DMR_PREVIEW_CONTENT_ENABLED;
  const body = await (await GET()).json();
  assert.ok(body.entries.some((item: { slug: string }) => item.slug === 'the-fast-and-the-furious'));
});
TS
run24 'node node_modules/@typescript/native/bin/tsc -p tsconfig.tests.json'
run24 'node --require ./scripts/test-path-alias.cjs --test .test-build/tests/preview-api-surface-coverage.test.js .test-build/tests/preview-cover-reel-gate.test.js .test-build/tests/synthetic-d5v2-route.test.js'
echo 'PASS: transitive synthetic route returns draft under OFF while D5 coverage stays green'
