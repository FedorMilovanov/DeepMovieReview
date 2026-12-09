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

## Post-merge exact-tree recheck

PR #160 was subsequently merged as `c54249a5d365587992cf62007021a0d0a901b52e`. GitHub reports the PR head `028b84a` and merge commit with the same tree SHA `4da5651f0d21d098e4fc41fee840f29b8a64ef9c`; the current `main` ref points at that merge commit. The merged tree still has `alpha >= 254` in `scripts/lib/contrast-pixels.mjs`, and both SPECTRUM inspector files are absent. A direct exact-main helper probe accepts 254 and 255, rejects 253. Therefore the required all-retained-frame `alpha === 255` gate is not present in current main.

The PR #160 hosted receipt is now terminal: axe, app-shell, macOS/Windows Actual AT, Chromium/Firefox/WebKit contrast, Gitleaks and CodeQL passed; **Native iOS Safari failed**. Its annotation reports the independent XCUITest timing out at 900,000 ms. This failure does not establish a product defect or native acceptance. The browser contrast PASSes are results on the merged tree with the relaxed helper and without the SPECTRUM inspector; they do not prove the all-frame opacity criterion.

I reapplied the v2 patch to a fresh disposable codeload of exact `main@c54249a`, not just the former PR head: `git apply --check` passed, `tests/style-contract.test.mjs` passed 110/110 on Node `v22.22.3`, and the helper rejected 254 while accepting 255. This remains scratch evidence only—the patch has not been integrated or run in hosted WebKit/iOS on main, and no full repository suite/build or SEXTANT acceptance was performed.

PR #172 closed **without merge** at `94a0aa68502aad765a47cf2a3d3bf70da2abd053`; its last two commits are iOS screenshot-diagnostic changes, and its alpha-relaxed helper is unchanged. PR #174 also closed without merge at `8acec5f8c7b3c1c0782dc0a571aa7630c9042390`. The newer convergence PR #176 remains OPEN / DIRTY at `dbd23e6e465782b7c761575b7449560cdfae75d7`, based on `main@6edf0d4`, not the current merged tree; its own browser contrast passes are not a substitute for testing the current main composition.

The strict `alpha === 255` rule for every retained primary/attempt/verification frame remains mandatory. No synthetic or hosted contrast PASS here identifies the historical alpha-254 cause or substitutes for an actual strict-inspector run on the current composed tree.
