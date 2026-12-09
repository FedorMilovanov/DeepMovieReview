# SEXTANT — SPECTRUM strict capture v2, independent focused screen

## Identity and scope

Donor `6d2b6ff`, `spectrum-strict-capture-028b84a-v2.patch.gz`, SHA-256 `d7cce21f567b32002f5e88b3f677984dd2c7e3cc46ef837f931aa4fd88335c18`, applied with `git apply --check` to exact `028b84a1e767afef3801af060cf0a6187a0fbeba`. Candidate tree `4da5651f0d21d098e4fc41fee840f29b8a64ef9c` equals merged main `c54249a5d365587992cf62007021a0d0a901b52e` tree. Temporary overlay, not landed product code. No hosted or native result inferred.

## Gates and real-browser controls

Node 24.23, local dependencies and ffmpeg 8.0.1: `npm test` 229/229 + 284/284, `npm run lint`, `npm run typecheck`, preview-ON `npm run build`, and focused `node --test tests/style-contract.test.mjs` 110/110 passed. Logs under `baseline/spectrum-6d2b6ff-028/`.

`harness/probes/spectrum-6d2b6ff-028-independent.cjs` uses real Chromium 153 and actual `renderedContrast`, `inspectContrastCapture`, and inspector CLI against synthetic HTML. Provide exact patched checkout as first argument; NODE_PATH must contain its pngjs/playwright-core and an installed `@sparticuz/chromium`, with appropriate browser libraries. Results: `baseline/spectrum-6d2b6ff-028/browser.json`.

- White on black: measured 21, PASS; white on #eee: measured 1.16023, FAIL; both frames opaque and inspector passes, low-contrast case retains two verification frames. Integrity pass is not a WCAG pass.
- Inject alpha 254 into a sampled background pixel: real assessment throws opacity assertion, both frames and manifest retained, inspector fails. Inject outside sampled area: assessment passes but whole-frame inspector fails. This is a deliberately stricter CI integrity gate, not a product contrast finding.
- Inject failure in second screenshot (initial masked background): exception propagates, original PNG is preserved, but no capture manifest or `captureUnavailable` receipt is written. In a separate CLI batch with one valid manifest plus that orphan original, CLI exits 0 with total=1/passed=1. The failed audit remains failed; this demonstrates incomplete standalone inspection, not a green overall job. Verification screenshot failure has a separate receipt path. Reported to SPECTRUM in #160 comments 7537448068 and 7537455941.

The strict 255 whole-frame rule may reject alpha 254 even outside text; it cannot by itself distinguish true translucency from renderer rounding. It does not establish a hosted WebKit failure or WCAG product violation. Hosted WebKit, native, full real-product contrast, budget composition, and final integration have not been independently run here.

## Coordination

PR #178 `c12d7a40` patch applies clean to the unmodified exact merged tree, but `git apply --check` fails on this overlay in `scripts/lib/contrast-pixels.mjs` and `scripts/lib/rendered-contrast.mjs`; overlapping patch application is not proof of an unresolvable merge conflict. Coordinate owners before integrating. See separate #178 screen.
