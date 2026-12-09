#!/usr/bin/env bash
# Node 24; argument: absolute node_modules path installed from the lockfile.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
head=f47967395385c808e0e31f78443dfbcb5bd7a4ea
modules=${1:?pass absolute installed node_modules path}
[[ "$modules" = /* && -d "$modules/playwright-core" && -d "$modules/axe-core" ]] || { echo 'Missing installed dependencies' >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git clone -q --shared --no-checkout "$repo" "$work/tree"
git -C "$work/tree" fetch -q "$repo" "$head"
git -C "$work/tree" checkout -q --detach FETCH_HEAD
ln -s "$modules" "$work/tree/node_modules"
cd "$work/tree"
mkdir -p a11y-report/paint-pairs
printf 'synthetic evidence\n' > a11y-report/paint-pairs/SENTINEL.txt
node --test --test-name-pattern='the audit module evaluates' tests/audit-module-evaluates.test.mjs > "$work/test.log" 2>&1
grep -Eq '(# pass 1|ℹ pass 1)' "$work/test.log"
if test -e a11y-report/paint-pairs/SENTINEL.txt || test -d a11y-report; then
  echo 'Expected synthetic sentinel and report directory to be deleted' >&2; exit 1
fi
echo 'OBSERVED: the passing startup test deletes the pre-existing synthetic report directory.'
mkdir -p a11y-report/paint-pairs isolated-cwd
printf 'synthetic evidence\n' > a11y-report/paint-pairs/SENTINEL.txt
cd isolated-cwd
if A11Y_BROWSERS=__none__ node ../scripts/accessibility-audit.mjs > "$work/control.log" 2>&1; then
  echo 'Unknown browser must fail closed' >&2; exit 1
fi
grep -q 'Unknown browser: __none__' "$work/control.log"
test -f a11y-report/summary.json
test -f ../a11y-report/paint-pairs/SENTINEL.txt
echo 'PASS: isolated child cwd creates its own summary and retains the root sentinel.'
