#!/usr/bin/env bash
# Isolated executable counterexample for AXIOM D5; see accompanying audit.
set -euo pipefail
repo="$(git rev-parse --show-toplevel)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
base=97607faf8a1f3b79becb2bae8a16a221c2fc496d
donor=982f9f536baa8c6a4bc393139912036ff89fb05c

git -C "$repo" archive "$base" | tar -x -C "$tmp"
git -C "$repo" show "$donor:docs/123-AXIOM/D5-api.patch" > "$tmp/d5.patch"
(cd "$tmp" && printf '%s  %s\n' '737a75aa8645556825f1ff135e935c1330dd7d718c9af7a6a557b24edf771ea7' d5.patch | sha256sum -c - && git apply --check d5.patch && git apply d5.patch)
cd "$tmp"
npx --yes --package=node@24 --package=npm@11 -c 'npm ci'
run24() { npx --yes --package=node@24 --package=npm@11 -c "$1"; }
run24 'node scripts/run-regression-tests.mjs' > baseline.log 2>&1
grep -E 'every preview-serving|gate suite is sensitive|ℹ (tests|pass|fail)' baseline.log

grep -q 'preview-cover-reel-gate.test.js' scripts/run-regression-tests.mjs && { echo 'Unexpected: handler suite is registered' >&2; exit 1; }
python3 - <<'PY'
p = 'src/app/api/preview-cover-reel/route.ts'
s = open(p).read()
before = 'isPreviewContentEnabled() ? getDraftCoverReelEntries() : []'
assert s.count(before) == 1
open(p, 'w').write(s.replace(before, 'getDraftCoverReelEntries()'))
PY
run24 'node scripts/run-regression-tests.mjs' > mutant-runner.log 2>&1
grep -E 'every preview-serving|gate suite is sensitive|ℹ (tests|pass|fail)' mutant-runner.log
run24 'node node_modules/@typescript/native/bin/tsc -p tsconfig.tests.json'
set +e
run24 'node --require ./scripts/test-path-alias.cjs --test .test-build/tests/preview-cover-reel-gate.test.js' > direct-gate.log 2>&1
status=$?
set -e
grep -E 'runtime gate is read|ℹ (tests|pass|fail)' direct-gate.log
if [ "$status" -eq 0 ]; then echo 'Expected direct gate suite to reject the mutant' >&2; exit 1; fi
grep -q '✖ the runtime gate is read per request' direct-gate.log
echo "PASS: mutated overlay runner passed; directly executed gate suite exited $status"
