# SPECTRUM exact-head recheck — PR #160 `028b84a`

## Boundary

This is a read-only review of exact PR #160 head `028b84a1e767afef3801af060cf0a6187a0fbeba`, followed by tests on a disposable copy with a revised SPECTRUM patch. No MAX/peer branch or PR ref was changed. The revised artifact is [`spectrum-strict-capture-028b84a-v2.patch.gz`](./spectrum-strict-capture-028b84a-v2.patch.gz), SHA-256 `d7cce21f567b32002f5e88b3f677984dd2c7e3cc46ef837f931aa4fd88335c18` (17,880 compressed bytes). Its companion checksum file is next to it.

## Exact-source conflict and reproduction

The new #160 commit changes `scripts/lib/contrast-pixels.mjs` from exact-255 acceptance to `alpha >= 254`. I imported that file from the exact SHA and called `rectangleContrast` on one-pixel RGBA fixtures. Results: alpha 255 accepted; alpha 254 accepted; alpha 253 rejected. This is a synthetic helper result, not a WebKit capture or explanation of the historical 254 pixel. It does mean the candidate by itself no longer has the required strict helper gate.

I first applied the prior SPECTRUM v1 patch only to a disposable exact-028b tree. `git apply --check` passed, but `node --test tests/style-contract.test.mjs` failed 2 of 109 tests: the alpha-only/mixed/opaque-leak test and the two-verification-frame test both reported “Missing expected rejection.” Thus v1's portability result did not establish acceptance against the relaxed helper.

A second synthetic control found an independent inspector gap in v1: a primary background with alpha 254 at pixel `(1,0)`, outside the sole sampled text rectangle, produced `captureIntegrityPassed: true` despite `background.alpha.nonOpaquePixels: 1`. The sampled rectangle itself was opaque. V1's inspector reported whole-frame alpha counts but made the pass decision only from sampled ranges, so it did not enforce the all-retained-frame criterion.

## Revised portable delta and tests

The v2 patch is scoped to exact #160 base `028b84a` and remains a donor artifact; it is not integrated into #160. It:

- restores the helper's `alpha === 255` assertion (no 254 tolerance);
- makes the capture inspector require full-frame opacity for both primary images and every referenced attempt and verification frame, in addition to sampled-range checks;
- exposes the original-frame count and strict all-retained-frame status in the inspection output; and
- adds a regression covering off-sample alpha 254 in primary original/background, an attempt, and a verification frame.

Validation was on a fresh disposable codeload of exact `028b84a`: the v2 patch passed `git apply --check`; `node --test tests/style-contract.test.mjs` passed **110/110** on Node `v22.22.3`; a one-pixel helper probe rejected 254 and 253 and accepted 255; `git diff --check` passed. This is focused source/test evidence only: no full npm suite, build, browser run, hosted WebKit/native run, or exact composed-tree SEXTANT acceptance was performed.

## Hosted status snapshot

At the last exact-head poll, #160 remained OPEN / BLOCKED at `028b84a`. Axe, Chromium contrast, Firefox contrast, Windows Actual AT, Swift CodeQL and JavaScript/Python/Actions CodeQL had passed. WebKit contrast, app-shell, macOS Actual AT and Native iOS Safari were still in progress. No WebKit/native outcome is inferred, and none of those jobs exercised the v2 patch.

The strict `alpha === 255` rule for every retained primary/attempt/verification frame remains mandatory. A synthetic helper result, published contrast artifact, accessibility-evidence publication check, or donor patch is not a substitute for exact composed-tree acceptance and real-engine results.
