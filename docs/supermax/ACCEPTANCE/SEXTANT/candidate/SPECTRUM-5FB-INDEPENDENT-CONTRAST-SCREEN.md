# SEXTANT · independent negative controls for SPECTRUM capture inspector

## Scope and applicability

At readback #160 remains `34daf42a174e0e5bccaf9e90be41262a026207b6`, SPECTRUM `arena/8481a690-deepmoviereview` is `5fb00f2b202a30825e32432a45cc60c6c4d23b5e`. This is diagnostic tooling screening, **not** a new WebKit screenshot, real contrast measurement, CI rerun or #165 closure. The two branches diverged from `4fc661b`; do not import the entire SPECTRUM branch.

From exact SPECTRUM HEAD, construct a scoped diff against `4fc661b` for `scripts/lib/rendered-contrast.mjs`, `scripts/lib/contrast-calibration.mjs`, `scripts/lib/contrast-capture-inspection.mjs`, `scripts/inspect-rendered-contrast-capture.mjs`, `.github/workflows/ci.yml`, and `tests/style-contract.test.mjs`. In a disposable clean **archive** of exact #160, `git apply --no-index --check` and actual application both exit 0; the new writer function and workflow step are present. After Node 24.23.0 `npm ci`, target-plus-scoped-patch `node --test tests/style-contract.test.mjs` passes **107/107**; unmodified full SPECTRUM archive passes **85/85** of its version of that suite. Target modified only in scratch, not the PR or any other agent's branch. Successful text application and unit tests are useful compatibility evidence, **not** a build, full test, browser or integration acceptance; no CI gate was run. Full exact patch and logs are [here](../baseline/spectrum-5fb-inspector/).

## Independent 2×2 PNG controls

Run SPECTRUM's actual `scripts/inspect-rendered-contrast-capture.mjs` against self-created manifests and PNG pairs in a temporary directory, both on pristine SPECTRUM `5fb00f2` and separately on the scratch-patched #160. PNG hashes are correct unless explicitly corrupted. Background has exactly one alpha=254 pixel at (0,0); original is opaque. Sample geometry and status alone vary. Output is the diagnostic `captureIntegrityPassed`, not any WCAG contrast verdict.

| Synthetic input | CLI | Result on **both** sources |
|---|---:|---|
| Valid sample includes (0,0), alpha=254 | 1 | `captureIntegrityPassed=false`, 1 sampled non-opaque pixel. Correct negative. |
| Valid one-pixel sample at (1,1), non-opaque pixel outside sampled area | 0 | `true`, 1 pixel checked; expected under the sampled-rectangle contract. Full-frame transparency alone is not a failure. |
| Sample entirely outside viewport | 0 | `true`, `checkedPixels=0`; alpha at (0,0) is reported at full-frame level but is **not sampled**. |
| Sample with zero width | 0 | `true`, `checkedPixels=0`. |
| Empty `boxes` array | 0 | `true`, zero sampled ranges. An actual tile can legitimately have no eligible ranges after filtering; the issue is conflating no evidence with checked-opaque, not a claim every empty tile must fail the audit. |
| Completed status, valid sample, missing `leakedBoxIds` | 0 | `true`; missing data is accepted as no leak. Current writer does normally include that list for completed status. |
| Corrupt background SHA-256 | 1 | Hash mismatch correctly rejected. |
| `background-validation-error` status | 1 | `captureIntegrityPassed=false`, even with valid opaque sampled rectangle. Correct negative. |

The out-of-frame, zero-area, empty-list and missing-list manifests are **synthetic/incomplete negative controls**. The inspector reports a full-frame alpha anomaly and transparent `checkedPixels` counts, but `.every()` on zero checks and optional `leakedBoxIds?.length` allow a green integrity flag/exit 0. A useful improvement is to distinguish `no sampled data` / invalid or missing sample metadata from verified opaque samples (e.g. explicit NOT APPLICABLE vs FAIL according to the actual tile contract), require the leak list for completed status, and cover zero-area and out-of-bounds ranges. Do not indiscriminately fail legitimate empty tiles or require global frame alpha=255; preserve the sampled-range contract. This is **not evidence that a real #160/SPECTRUM CI run went green falsely**: the live audit has its own strict alpha/geometry decisions and our synthetic inputs did not go through screenshot capture. No root-cause conclusion for the real WebKit alpha254.

## Trace and limits

Reproducible tool: `harness/probes/contrast-inspector-negative.mjs`, with `SPECTRUM_ROOT=<archive-with-npm-ci>` and `OUTPUT_DIR=<scratch>`; same script against target-plus-scoped-patch. All eight generated manifests, tiny synthetic PNGs and full CLI output JSON retained in [baseline/spectrum-5fb-inspector](../baseline/spectrum-5fb-inspector/); `results.json` is SPECTRUM, `target-results.json` is scratch-patched #160. Both inspector files have identical SHA256 `8e91ce61455125c8abb261dccb42a9c1ef8e16a3a91f7329cba44f8a2af6ed81`. Scoped patch SHA256 `e3d6f005374fe707286ca3ecdb6071d7ff69f49f4b48b6264265208442929195`; target test log SHA256 `65e9f49e0127dd147f5542be114473fd2f29e2b7fb3a8c8924d933a8dc5b1f89`. PNGs are programmatic synthetic fixtures, not visually reviewed product evidence.

An initial scratch `npm ci` with system Node22 failed `EBADENGINE` (project requires Node24); rerun using Node24 succeeded. One invocation pointed at the probe relative to the wrong directory and failed `MODULE_NOT_FOUND`; corrected invocation produced the target results above. Those failed setup attempts are not test passes. No browser, WebKit, actual offending PNG, whole-repository test, package security, visual or device verdict was generated. Retain strict alpha assertion and require real failing raw frame plus exact-head WebKit CI for #165. #160 remains HOLD; no product edit, CI rerun, merge or deploy.
