# Exact canonical 45284 budget replay

Candidate: `45284b9d2539fff0a3e2b5881707955b6de258e4`. The existing `../bc61-escaped-byte-budget.patch` applies without conflict (`git apply --check`, then actual apply). No new patch variant is necessary. Both resulting files equal the owned, previously tested implementation byte for byte.

Fresh Node 24 real-process CLI test replay: **13/13 PASS** (`after.log`). Negative control: the same expanded tests against the exact canonical unmodified reporter, copied alongside the real helper, yield **6 PASS / 7 FAIL**, exit 1 (`before.log`). Thus the current canonical still exhibits the escaped UTF-8 boundary defect; the tests are not green merely because fixtures changed.

Scope receipt in `scope.json`: byte equality to canonical for package.json, regression runner, regression.test.ts, and audit-report helper. The patch touches none of these, so accepted AXIOM/PULSE regression union and suite registration are not rewritten. This is a touched-file replay in a partial archive, **not** a fresh full checkout/full-suite run, typecheck/build/browser/hosted or security acceptance. Earlier independent full overlay acceptance remains attributed to SEXTANT, not this run.

Reproduction from repository root (use an empty scratch directory):

```sh
git archive 45284b9d2539fff0a3e2b5881707955b6de258e4 \
  scripts/report-interrupted-reader.mjs scripts/lib/audit-report.mjs \
  tests/interrupted-reader-diagnostics.test.mjs package.json \
  scripts/run-regression-tests.mjs tests/regression.test.ts | tar -x -C "$SCRATCH"
# PATCH is the absolute path of ../bc61-escaped-byte-budget.patch
(cd "$SCRATCH" && git apply --check "$PATCH" && git apply "$PATCH")
(cd "$SCRATCH" && npm exec --yes --package=node@24 -- node --test tests/interrupted-reader-diagnostics.test.mjs)
git show 45284b9d2539fff0a3e2b5881707955b6de258e4:scripts/report-interrupted-reader.mjs > "$SCRATCH/scripts/report-baseline.mjs"
(cd "$SCRATCH" && DMR_DIAGNOSTIC_SCRIPT="$SCRATCH/scripts/report-baseline.mjs" npm exec --yes --package=node@24 -- node --test tests/interrupted-reader-diagnostics.test.mjs)
# Last command deliberately exits 1 (6 pass, 7 fail).
```

An initial archive command requested a nonexistent optional claim-reliability path and failed before extraction; removed that irrelevant path, then executed the replay above successfully. Scratch paths in retained test output are replaced by `<replay>`; trailing whitespace normalized; no semantic test output edited. MAX remains sole integrator. No foreign writes, no rerun of hosted CI, no gate waiver.
