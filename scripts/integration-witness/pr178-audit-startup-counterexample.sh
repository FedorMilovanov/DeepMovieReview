#!/usr/bin/env bash
# Reproduce actual startup failure + a synthetic positive control on #178.
# Usage: bash scripts/integration-witness/pr178-audit-startup-counterexample.sh /absolute/path/to/installed/node_modules
# Use Node 24 and dependencies installed from the pinned checkout's lockfile.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
head=30453b708346170fb639f6c8f70bcc29f2aaa20e
modules=${1:?pass the absolute path to installed node_modules}
[[ "$modules" = /* && -d "$modules/playwright-core" && -d "$modules/axe-core" ]] || { echo 'Missing installed dependencies' >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git clone -q --shared --no-checkout "$repo" "$work/tree"
git -C "$work/tree" fetch -q "$repo" "$head"
git -C "$work/tree" checkout -q --detach FETCH_HEAD
ln -s "$modules" "$work/tree/node_modules"
cd "$work/tree"
node --test tests/axe-audit-budget.test.mjs tests/route-budget-property.test.mjs > "$work/tests.log" 2>&1
grep -Eq '(# pass 10|ℹ pass 10)' "$work/tests.log"
if A11Y_BROWSERS=synthetic-unknown node scripts/accessibility-audit.mjs > "$work/broken.log" 2>&1; then
  echo 'Expected actual audit startup to fail' >&2; exit 1
fi
grep -q 'ReferenceError: ROUTE_VISITS is not defined' "$work/broken.log"
test ! -e a11y-report/summary.json
echo 'OBSERVED: audit startup ReferenceError, no summary; 10 focused tests pass.'
node --input-type=module <<'NODE'
import assert from 'node:assert/strict'; import {readFileSync,writeFileSync} from 'node:fs';
const file='scripts/accessibility-audit.mjs', needle='const ROUTE_BUDGET_FACTS =';
const s=readFileSync(file,'utf8'); assert.equal(s.split(needle).length,2);
writeFileSync(file,s.replace(needle,'const ROUTE_VISITS = selected.length * 2 * routes.length;\n'+needle));
NODE
if A11Y_BROWSERS=synthetic-unknown node scripts/accessibility-audit.mjs > "$work/control.log" 2>&1; then
  echo 'Unknown-browser control should fail closed' >&2; exit 1
fi
node --input-type=module <<'NODE'
import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
const summary=JSON.parse(readFileSync('a11y-report/summary.json','utf8'));
assert.equal(summary.routeBudget.routeVisits,10);
assert.ok(summary.failures.some(message => message.includes('Unknown browser')));
NODE
echo 'PASS: with only the missing declaration restored, controlled unknown-browser failure writes a summary.'
