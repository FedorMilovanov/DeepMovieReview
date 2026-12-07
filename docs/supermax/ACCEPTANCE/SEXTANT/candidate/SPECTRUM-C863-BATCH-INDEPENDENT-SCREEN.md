# SEXTANT · SPECTRUM c863 empty-batch delta and diagnostic controls

## Exact scope

At readback #160 is OPEN at `34daf42a174e0e5bccaf9e90be41262a026207b6`; SPECTRUM is `c86388411fc017b1c29828cd6d235a3332be0a7f`, directly following `83d3791fbefd71c07300ebc97086a29079211a16`. The delta changes only the inspector CLI, its test and diagnostic documentation. No SPECTRUM PR found. This is an independent synthetic diagnostic-tool screen, **not** actual WebKit/iOS evidence, a WCAG verdict, #165 closure or integrated acceptance.

A six-file SPECTRUM diff from common `4fc661bfb564318bee37c0df771a5e32c9069dd6` (rendered-contrast writer, calibration, inspection library, inspector CLI, workflow and style test) passes `git apply --no-index --check` and applies in a disposable clean archive of exact #160. SHA-256 of [the exact scoped patch](../baseline/spectrum-c863-batch/scoped.patch): `8b4ce2c9f6da3d6659faa3e28ca7b6be02bd4669a906bb619289d5b2d4ec6ab6`. With Node 24.23.0 and fresh `npm ci`, target-plus-patch style-contract suite **107/107** and full SPECTRUM archive's suite **85/85** pass. These establish text and selected unit-test compatibility only; not a production build, whole suite or live workflow. Both still use strict `assert.equal(alpha, 255)` in the actual rectangle pixel oracle; no alpha relaxation is included in this scope.

## Controlled A/B and negative cases

We ran the actual CLI in three separate roots: exact previous SPECTRUM `83d3791`, exact current SPECTRUM `c863884`, and #160 plus scoped patch. Fixtures are small 2×2 synthetic PNGs; the original is opaque, the background has one alpha=254 pixel at (0,0), with correct hashes unless deliberately corrupted. Batch mode and single-manifest mode are exercised separately. We also reproduce the relevant `node ... | tee ...` with `bash --noprofile --norc -e -o pipefail`, the explicit GitHub Actions bash shell's error semantics; this is **not** an actual Actions execution. All three roots behave alike except as noted:

| Input | Previous | Current and patched target |
|---|---|---|
| Empty directory | exit 1, error on stderr, zero-byte stdout/tee output | exit 1, parseable JSON with `errors[0].code=no-capture-manifests`, `summary.total=0`, `summary.failed=0`, no stderr |
| Valid sample (1,1), alpha254 outside sampled rectangle | exit 0 | exit 0, integrity true; correct sampled-region semantics |
| Sample includes alpha254 at (0,0) | exit 1 | exit 1, integrity false and 1 sampled nonopaque pixel |
| Completed manifest missing or malformed leak list, or containing an error | exit 1 | exit 1, integrity false |
| Wrong background SHA256 | exit 1 | exit 1 |
| Out-of-frame sample, integer-coordinate zero-width sample, or empty boxes | exit 0 | exit 0, integrity true; respectively 0, 0, and no sampled pixels/ranges |
| Zero-width at fractional x=0.2 and y=1 | exit 0 | exit 0; rounding produces **1 checked pixel** even though logical width is 0 |

The shell+tee control preserves exit 1 for both an empty directory and alpha254 inside the sample, and exit 0 for the valid opaque sample, on all three roots. Unlike the previous CLI, the current empty-directory `tee` output is valid JSON. Consumers must check `errors` as well as `summary.failed`: the new report correctly leaves `summary.failed=0` because there are no captures, while the CLI checks both and exits 1. This does not test every downstream consumer.

The missing-list case is **fixed relative to our earlier `5fb00f2` screen**, and already failed as expected on immediately preceding `83d3791`; do not attribute this improvement to `c863884` alone. The no-data geometry behavior predates `c863884` and remains an inspector-contract limitation, not a new regression. In single-manifest reports pixel counts are explicit; the compact batch summary reports a range count but omits `checkedPixels` for zero-data ranges, making the no-data/verified distinction easy to miss. Synthetic invalid or incomplete records do not establish that live capture can produce them or that CI went falsely green. Some genuinely filtered tiles can have zero boxes, so classify N/A/unknown vs malformed rather than blanket-failing all empty tiles or requiring entire-frame opacity. In live audit the measurement and coverage checks are separate; source inspection shows the final assessment requires nonempty ranges, no missing/failed ranges, and no tile limit. We did not exercise that entire path here.

## Reproduction and limits

Probe: [spectrum-c863-batch-controls.mjs](../harness/probes/spectrum-c863-batch-controls.mjs), `SPECTRUM_ROOT=<archive with pngjs installed> OUTPUT_DIR=<scratch> node <probe>`; previous archive reused current `node_modules` in scratch. [Raw evidence](../baseline/spectrum-c863-batch/) includes inputs, full per-root result JSON with direct-manifest checked pixel counts, empty and alpha batch/tee output, `npm ci` and suite logs. Synthetic PNGs are not product screenshots. This does not determine the real WebKit alpha254 cause or validate a CI upload; keep #160 HOLD, #165 OPEN and the existing strict alpha=255 gate.
