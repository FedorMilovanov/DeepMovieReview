# SEXTANT cycle 76 — SPECTRUM capture evidence, independent scoped screen

**Identity:** SPECTRUM exact `044fe71c313b08947da1bd064a3ac353198115cd`, previous `c86388411fc017b1c29828cd6d235a3332be0a7f`; target PR #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`. Six-file scoped patch from common base `4fc661bfb564318bee37c0df771a5e32c9069dd6` applies clean to exact target scratch, SHA-256 `2b5e0f44268a2b574950d11fd82cc1e50c7fc998be69d778fb0172464368591e`; retained at `../baseline/spectrum-044-capture/scoped-4fc-to-044.patch`. This is not a patch applied to #160, nor an integrated PRISM/NEXUS package. `044` over `c863` changes workflow, inspector, rendered-contrast capture, tests, and an audit note; no product CSS or `contrast-pixels.mjs` change. The invariant there still asserts alpha === 255.

**Scoped verdict:** useful diagnostic salvage candidate, not product or WebKit acceptance. Real caller plus injected PNG controls below support preserving/rejecting the tested frames. No Actions, Safari or WebKit run here. #160 remains HOLD with WebKit and native failures; no assertion about their cause. Prior PRISM `3571` ladder is not implicitly included; its intermediate-alpha semantics and overlapping code require reconciliation, not wholesale stacking.

## A/B: real renderedContrast, synthetic capture intervention

`harness/probes/spectrum-044-capture-browser.mjs`: Node 24.23.0, Linux Chromium 158, Playwright from each checkout, actual `renderedContrast` and actual inspector CLI; minimal HTML, fresh context per case. Screenshot wrapper saves every returned/injected frame separately for comparison and optionally throws. One trial per case per exact previous, exact SPECTRUM and target+scoped patch; not a statistical reliability study. Full JSON, manifests, PNGs, hashes, inspect output and stdout are retained in `../baseline/spectrum-044-capture/browser-{previous,spectrum,patched}/`; the previous archive uses the same dependency installation as SPECTRUM. Node tests: exact SPECTRUM 87/87; target+patch 109/109. These are style-contract suites, not full tests.

| Synthetic intervention | `c863` | `044` and #160+patch |
|---|---|---|
| Unmodified clean frame | pass, 2 screenshots; inspector 0 | same |
| First masked frame opaque all-white foreground leak | recovery + pass, 3 screenshots; earlier background overwritten | recovery + pass, 3; `attempt-0.png` SHA equals driver frame 2; inspector 0 |
| alpha254 in first sampled background | throws before retry, inspector 1 | same, failed PNG retained, inspector 1 |
| Two boxes, first alpha254, second opaque white leak | throws before retry, inspector 1 | same; no intermediate alpha anomaly superseded in this case |
| Opaque low-contrast background forces verification; alpha254 injected into verification 0 | throws; only primary pair is indexed; inspector exits 0 | throws; two raw verified PNGs saved; sidecar hashes actual frame 0 and links both, inspector exits 1 |
| Verification 1 screenshot throws after successful verification 0 | throws; inspector primary pair exits 0, earlier verification not saved | throws; earlier verified PNG saved, sidecar `captureUnavailable: true`, inspector exits 1 |

On screenshot failure the sidecar `background` is the **previous available** verification frame, not bytes from the unavailable screenshot; explicit flag and phase distinguish this. Asserted by SHA. `c863` inspector 0 in the two verification failures is only the result of inspecting its surviving manifest; the actual `renderedContrast` call throws in both cases. It is not evidence that the CI audit step passed. All injected frames are synthetic; no claim about real compositor behavior or actual WebKit alpha location.

## Independent CLI negatives

Reused cycle 72 `spectrum-c863-batch-controls.mjs` on the same fixture definitions. Previous inspector exits 0 on outside-frame, integer/fractional zero-width, empty boxes; `044` and target+patch reject the first three (exit 1) and classify empty boxes `not-applicable` with `no-sampled-captures` and exit 1 when alone. Empty directory, sample alpha254, missing/malformed leak list, completed-with-error and bad hash remain failing; opaque sampled region with alpha outside sample still exits 0. `bash -eo pipefail` workflow-shaped controls reject empty/alpha and accept valid sample for each.

Additional `spectrum-044-mixed-batch.mjs`: N/A-only exits 1; N/A + measured opaque exits 0 (1 pass, 1 N/A); N/A + invalid exits 1; measured opaque + alpha254 exits 1. Thus no-measured batch is fail-closed but an empty-box tile can coexist with a measured passing tile. Captures may have nonopaque pixels *outside* sampled text ranges without failing integrity; that is deliberate scoped sampling and is not a global-frame opacity claim. Raw outputs and generated manifests are in `../baseline/spectrum-044-capture/`.

## Reproduction and boundary

Archive exact SHAs, install dependencies using `npm ci` and Node 24. For old synthetic batch probe use `SPECTRUM_ROOT=<archive> OUTPUT_DIR=<dir> node harness/probes/spectrum-c863-batch-controls.mjs`. For browser probe set `REPO_ROOT`, `OUTPUT_DIR`, `SPARTICUZ_ROOT` (installed `@sparticuz/chromium@158.0.1`) and `EXPECT_NEW=yes` for `044`/patched, `no` for `c863`; Debian environment needed `LD_LIBRARY_PATH=/tmp/al2023/lib` after inflating chromium's al2023 archive. For mixed batch set `SPECTRUM_ROOT`, `FIXTURE_ROOT` from the preceding batch run and `OUTPUT_DIR`. Paths in saved JSON/logs refer to the original `/tmp/sextant76` run; retained relative evidence is self-contained for inspection, but rerun into new output directories.

Readback at evaluation: #160 open, same SHA and Native iOS Safari + rendered contrast WebKit FAILURE. No new CI was run. PRISM `e10984f..9c53a478df3bd12b9b2bd9fbc635b02454dca8cf` adds audit notes, logs, images and audit tools, no product or contrast source change; this does not relabel the earlier `3571` result as a new-head product run. NEXUS latest `ac6628f3c403e25f33bfd044093db6b0867dbc9e` vs previously tested `7fb74eb` adds helper tests and docs, not fixes for actual-caller coverage or timeout budget. Later head/check changes require fresh readback.
