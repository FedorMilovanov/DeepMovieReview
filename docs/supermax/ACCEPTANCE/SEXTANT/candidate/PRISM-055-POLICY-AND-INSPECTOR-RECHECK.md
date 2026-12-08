# PRISM `055b259` · reconciliation policy and inspector recheck

## Decision

**Not an admissible strict-policy port as packaged.** The updated reconciliation deliberately changes the inspector so an alpha-defective retained attempt can contribute to a PASS. That is an actual relaxation relative to SPECTRUM's fail-closed per-capture inspector, even though the final background remains opaque and the anomaly remains visible in report fields. In addition, the previously identified verification-frame caller/inspector mismatch persists. This is not a decision about any future alternative policy: the current direction is to preserve strict alpha=255 and avoid gate weakening. Do not port wholesale or reinterpret a synthetic PASS as WebKit acceptance.

## Exact composition and independent A/B

PRISM `055b259bcb9c886461668412e4e242bb16ebd23c` archive; copy the four published `docs/61-AUDIT-EVIDENCE/arena-43849a52/reconciliation/` files into their corresponding `scripts/` paths in scratch, and run their actual `renderedContrast` and CLI. This is a **scratch composition**, not #160. Comparator exact SPECTRUM `9c63f515a977614772155eabafc3fbbacd1bea9c` with its strict caller and inspector. SHA256: PRISM merged caller `a017e66462753d7456959a1194e1fb050974c5aa1c641dfbe569ec6a12fd0eef`, PRISM pixels `aab1922abb9e9643f87ccb77e9861d9b1130a8360bef8ef23ac3f9a72e160f5a`, PRISM inspector `efd4908da9e4267fa76ac2e0f6ca7f76aa9a722eede197cd2533541971f95623`, bundled inspector CLI `6186131b540b81a9f4d08cce437c8de59d20f3238cf9c7f7a8fa8445e9f80a1f`. Node24.23, Chromium158.0.8127.0/Linux/Playwright, minimal real page with synthetic injected screenshot PNGs, three fresh contexts per case/tree. Second and third runs concurrent. [Independent caller/CLI probe](../harness/probes/prism-055-inspector-independent.mjs), [exact sources, generated PNGs, manifests, per-run JSON, logs and CI receipts](../baseline/prism-055-inspector/).

| Controlled case | PRISM 055 caller + its inspector | SPECTRUM comparator |
|---|---|---|
| clean opaque | caller pass + inspector exit 0, 3/3 | pass + 0, 3/3 |
| clean alpha, opaque text-paint leak → clean retry | pass + 0, 3/3 | pass + 0, 3/3 |
| alpha254 only | caller throws; `judge-after` error sidecar recorded, inspector exit 1, 3/3 | caller throws with validation-error sidecar, inspector 1, 3/3 |
| alpha254 in box 0, independent opaque leak in box 1, then opaque retry | **caller pass + inspector exit 0**, 3/3; final alpha clean but attempt alpha254 retained and reported as one sampled defect; `captureAttemptsPassed=true` and `captureIntegrityPassed=true` | caller throws before retry, inspector 1, 3/3 |
| opaque primary low contrast; verification frame 0 sampled alpha254 and frame 1 clean | **caller pass but inspector exit 1**, 3/3 (`verificationFramesPassed=false`, one sampled defect) | caller throws and writes verification-error sidecar; inspector 1, 3/3 |

Positive update: the `alpha-first` judge-after failure now leaves an explicit failure manifest; the author's non-browser `reconciliation.test.mjs` passes **1/1** on exact package. It tests alpha-only, mixed and opaque leak, not the defective verification case above. The mixed result no longer has the earlier caller/inspector disagreement because the inspector was changed to pass that defective attempt; it is not evidence that the stricter prior gate was preserved. The verification frame is read in bound selection; this probe does not establish which frame wins.

## Attempt-metadata negative controls

Copy the actual mixed synthetic capture and change **only** `captureAttempts[0]` metadata; PNG files and hashes remain unchanged. Run both real inspectors. With the 055 inspector an attempt retaining sampled alpha254 still exits **0**, `captureIntegrityPassed=true` when `leakedBoxIds` is changed from `[1]` to `[]`, `[0]` (the defective box), or `[999]` (unknown id). Missing `leakedBoxIds`, explicit attempt error and invalid status each fail. Strict SPECTRUM inspector fails all seven versions because of the sampled alpha254. [Control script](../harness/probes/prism-055-attempt-metadata.mjs) and per-case data in baseline.

These are synthetic edited manifests, not evidence the genuine caller emitted false IDs, and not an exploit claim. They show that the new inspector's exception is **not constrained to the documented separate clean leaking box**; it tests only completed status, array existence and absent error, with no proof of that causal condition. If an authorized future policy permits supersession, it needs an explicit, auditable criterion and independent negatives; for current strict policy retain the SPECTRUM checks instead.

## Actual hosted check context (separate from synthetic controls)

GitHub Actions job metadata confirms main `6edf0d4a2052202238e9779010a1452893c24b39`, run `47962511335`, WebKit job `147128199582` **SUCCESS**, native job `147128199413` **FAILURE**. #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`, run `47696132753`, WebKit job `146229416807` **FAILURE** with annotation `webkit-390-0 /: Background PNG must be opaque; 254 !== 255`, native job `146229416925` **FAILURE**. Different revisions/runs are not an A/B experiment and do not establish whether candidate changes or environment caused the difference. Actual failed PNG/artifact remains unexamined. No new CI, gate change, physical device, macOS or product acceptance.
