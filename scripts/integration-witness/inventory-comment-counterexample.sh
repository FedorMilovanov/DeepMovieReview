#!/usr/bin/env bash
# Test only the inventory suite from PR #176 on a disposable post-merge archive.
set -euo pipefail
repo="$(git rev-parse --show-toplevel)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
main=c54249a5d365587992cf62007021a0d0a901b52e
pr=dbd23e6e465782b7c761575b7449560cdfae75d7
git -C "$repo" archive "$main" | tar -x -C "$tmp"
git -C "$repo" show "$pr:tests/test-inventory.test.mjs" > "$tmp/tests/test-inventory.test.mjs"
cd "$tmp"
python3 - <<'PY'
import json
p = 'package.json'
d = json.load(open(p))
before = 'node --test '
assert d['scripts']['test'].count(before) == 1
d['scripts']['test'] = d['scripts']['test'].replace(before, before + 'tests/test-inventory.test.mjs ', 1)
open(p, 'w').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
PY
node --test tests/test-inventory.test.mjs > baseline.log 2>&1
grep -q '# pass 3' baseline.log
echo 'PASS: baseline inventory 3/3'
cat > tests/synthetic-gate.test.mjs <<'JS'
import test from 'node:test';
import assert from 'node:assert/strict';
test('synthetic broken gate must fail', () => assert.fail('SYNTHETIC GATE FAILURE'));
JS
set +e
node --test tests/test-inventory.test.mjs > orphan.log 2>&1
orphan=$?
set -e
if [ "$orphan" -eq 0 ]; then echo 'Expected unregistered synthetic suite to be detected' >&2; exit 1; fi
grep -q 'synthetic-gate.test.mjs' orphan.log
echo 'PASS: inventory rejects an unmentioned orphan'
printf '\n# Synthetic mention ONLY: tests/synthetic-gate.test.mjs\n' >> .github/workflows/ci.yml
node --test tests/test-inventory.test.mjs > comment.log 2>&1
grep -q '# pass 3' comment.log
echo 'OBSERVED: workflow comment alone causes inventory 3/3 PASS'
set +e
node --test tests/synthetic-gate.test.mjs > actual.log 2>&1
actual=$?
set -e
if [ "$actual" -eq 0 ]; then echo 'Expected the synthetic suite itself to fail' >&2; exit 1; fi
grep -q 'SYNTHETIC GATE FAILURE' actual.log
echo 'PASS: directly executed synthetic suite still fails; it was never registered'
