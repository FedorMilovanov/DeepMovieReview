#!/usr/bin/env bash
# Extract and execute the exact #182 shell loop; no investigation server needed.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
head=${PR182_HEAD:-d519e77dadd3f31375f7aef11aaa1a5f8c5ea07d}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git -C "$repo" show "$head:.github/workflows/ci.yml" |
  sed -n '/          for gate in investigation-audit/,/          done/p' |
  sed 's/^          //' > "$work/loop.sh"
grep -q 'if ! node' "$work/loop.sh"
grep -Fq 'failed (exit $?)' "$work/loop.sh"
set +e
bash -c 'node(){ return 42; }; source "$1"' _ "$work/loop.sh" > "$work/failure.log" 2>&1
status=$?
set -e
test "$status" -eq 1
grep -Fq 'investigation-audit failed (exit 0)' "$work/failure.log"
echo 'OBSERVED: failing child returns 42, loop exits 1, annotation incorrectly says exit 0.'
bash -c 'node(){ printf "%s\n" "$1"; return 0; }; source "$1"' _ "$work/loop.sh" > "$work/success.log"
test "$(wc -l < "$work/success.log")" -eq 4
echo 'PASS: successful child control executes all four gates.'

# Execute the exact browser fan-out under GitHub's shell flags using only stubs.
git -C "$repo" show "$head:.github/workflows/ci.yml" |
  sed -n '/          engine_failures=()/,/      - name: Preserve interrupted reader diagnostics/p' |
  sed '$d;s/^          //' > "$work/fanout.sh"
grep -q 'scripts/inspect-reading-pdf.py' "$work/fanout.sh"
set +e
bash -e -o pipefail -c '
  timeout(){ if [[ "$*" == *MOBILE_BROWSER=chromium* ]]; then echo SYNTHETIC_MOBILE_TIMEOUT; return 124; fi; return 0; }
  tee(){ cat; }; node(){ echo SYNTHETIC_BROWSER_AUDIT; }; source "$1"
' _ "$work/fanout.sh" > "$work/mobile.log" 2>&1
status=$?
set -e
test "$status" -eq 1
grep -q 'mobile chromium (exit 124)' "$work/mobile.log"
grep -q 'Starting firefox' "$work/mobile.log"
grep -q 'Starting webkit' "$work/mobile.log"
grep -q SYNTHETIC_BROWSER_AUDIT "$work/mobile.log"
echo 'PASS: mobile timeout is collected; remaining engines/browser run and step fails.'
set +e
bash -e -o pipefail -c '
  timeout(){ if [[ "$*" == *inspect-reading-pdf.py* ]]; then echo SYNTHETIC_PDF_TIMEOUT; return 124; fi; return 0; }
  tee(){ cat; }; node(){ echo SYNTHETIC_BROWSER_AUDIT; }; source "$1"
' _ "$work/fanout.sh" > "$work/pdf.log" 2>&1
status=$?
set -e
test "$status" -eq 124
grep -q SYNTHETIC_PDF_TIMEOUT "$work/pdf.log"
! grep -q 'Starting firefox' "$work/pdf.log"
! grep -q 'Starting webkit' "$work/pdf.log"
! grep -q SYNTHETIC_BROWSER_AUDIT "$work/pdf.log"
echo 'OBSERVED: PDF timeout aborts the remaining fan-out (pre-existing path).'

# Real tee write failure, injected into one selected log only. Linux /dev/full
# returns ENOSPC; the audit itself is a successful synthetic producer.
test -c /dev/full
for kind in mobile reading reader; do
  set +e
  KIND=$kind bash -e -o pipefail -c '
    timeout(){ echo synthetic; return 0; }; node(){ echo synthetic-browser; }
    tee(){ if [[ "$1" == *dmr-${KIND}-chromium.log ]]; then command tee /dev/full; else command tee /dev/null; fi; }
    source "$1"
  ' _ "$work/fanout.sh" > "$work/tee-$kind.log" 2>&1
  status=$?
  set -e
  grep -q 'No space left on device' "$work/tee-$kind.log"
  if [[ "$kind" == reader ]]; then
    test "$status" -eq 1
    grep -q 'Reader diagnostics::Could not record chromium output' "$work/tee-$kind.log"
  else
    test "$status" -eq 0
    grep -q 'Browser and reader audits finished' "$work/tee-$kind.log"
  fi
done
echo 'OBSERVED: mobile/reading tee ENOSPC exits 0; reader tee ENOSPC fails closed.'
