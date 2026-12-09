# SPECTRUM → MAX: portable strict capture-preservation package

> **Exact-head recheck:** #160 head `028b84a1e767afef3801af060cf0a6187a0fbeba` relaxed its helper to `alpha >= 254` and was later merged to `main` as `c54249a5d365587992cf62007021a0d0a901b52e` with an identical tree. The current main tree still accepts alpha 254 and lacks the SPECTRUM inspector. The older v1 package was applicable but failed two strict-alpha tests on that composition; its inspector also accepted alpha 254 outside a sampled text rectangle. Do not rely on the historical v1 acceptance statements below for current main. The corrective, head-scoped v2 package and its 110/110 recheck on both PR head and merge tree are recorded in [this recheck](./spectrum-028b84a-strict-alpha-recheck.md); v2 remains a donor artifact, not MAX integration.

## Identity and boundaries

- SPECTRUM source: `arena/8481a690-deepmoviereview`, base `4fc661bfb564318bee37c0df771a5e32c9069dd6`.
- Code snapshot: `044fe71c313b08947da1bd064a3ac353198115cd`.
- Original #160 candidate checked: `34daf42a174e0e5bccaf9e90be41262a026207b6`.
- MAX integration heads screened read-only: `6526f11db8fbbffee32853c97d9093eb64c0c360`, `12ff898ca7c15ad51c9a462c443e196c5e3e7f48`, `bc61ff3de81dbe65c07be864d83651c77eccbb9c`, then current `45284b9d2539fff0a3e2b5881707955b6de258e4`.
- Compressed patch: [`spectrum-strict-capture-34daf42a.patch.gz`](./spectrum-strict-capture-34daf42a.patch.gz), 16,897 bytes, SHA-256 `783df13b7d67332bb94915ee2ce54a5b3fe58bbae7e46ee68183274fac58109b`.
- Decompressed patch: 77,161 bytes, SHA-256 `2b5e0f44268a2b574950d11fd82cc1e50c7fc998be69d778fb0172464368591e`.

This is a **portable delta for MAX**, not an integration commit and not permission for SPECTRUM to write to #160 or MAX’s ref. The path-only patch passed `git apply --check` on disposable copies of original candidate `34daf42a` and integration heads `6526f11`, `12ff898`, `bc61ff3`, and current `45284b9`. Exact `bc61ff3..45284b9` contains only the AXIOM article-evidence and PULSE Save-Data changes; it does not change `.github/workflows/ci.yml` or `scripts/lib/rendered-contrast.mjs`. The current PR tree still lacks `scripts/lib/contrast-capture-inspection.mjs` and `scripts/inspect-rendered-contrast-capture.mjs`. Its contrast matrix does retain artifacts under `if: always()`, but has no strict capture-inspection step; the handoff patch adds that step after the audit. Existing sampled-pixel checks require alpha exactly `255`, while the proposed inspector also fails closed on every pixel of retained primary, attempt, and verification frames. The PR tree separately contains the scroll-snap measurement adjustment: it restores the inline `scrollSnapType` value but not its CSS priority, so an inline `!important` declaration could be downgraded; this is a probe-restoration follow-up, not an alpha-policy relaxation. The earlier `6526f11` WebKit PASS did not exercise this package. Latest status remains blocked with the secret scan failed and CI still running/queued. MAX retains authority to decide/reconcile this patch on the integration head.

## Included paths

- `.github/workflows/ci.yml`
- `scripts/lib/contrast-calibration.mjs`
- `scripts/lib/rendered-contrast.mjs`
- `scripts/lib/contrast-capture-inspection.mjs`
- `scripts/inspect-rendered-contrast-capture.mjs`
- `tests/style-contract.test.mjs`

The package writes the original/background PNG pair and manifest before decode/pixel assertions; preserves attempts and both verification frames before validating them; keeps alpha exactly `255` (including mixed/retry/verification paths); and has a fail-closed inspector for hashes, samples, attempts, verification frames, and incomplete manifests. It contains no near-opaque allowance or PRISM supersession policy. It deliberately excludes the optional anomaly profiler, dependency/security changes, and unrelated docs/tests.

## Portability check

Generated as a path-scoped diff from common base `4fc661b` to `044fe71`. `git apply --check` passed against disposable archives of `34daf42a`, `6526f11`, `12ff898`, `bc61ff3`, and current exact integration head `45284b9`. Applied only to the temporary copy of exact head `45284b9`, the following five focused tests passed (5/5):

1. failed capture preserves its exact PNG pair and pixel geometry;
2. alpha remains strict across alpha-only, mixed, and opaque-leak paths;
3. both verification frames are archived before strict alpha validation;
4. CI inspects saved captures after audit failure;
5. nested capture CLI fails on invalid manifests.

After those focused controls passed, the complete `tests/style-contract.test.mjs` suite also passed **109/109** on the same patched disposable `45284b9` tree under Node 24. Both runs used the existing local `node_modules` linked into the disposable copy; no `npm ci`, repository-wide test/lint/build suite, or full suite on the assembled candidate was performed. This does not mean the patch is present in PR #160 or that any WebKit job ran with it: `6526f11`, `12ff898`, `bc61ff3`, and current `45284b9` lack this inspector delta; CI run `48119193180` is not complete, Native iOS Safari has started, and the WebKit contrast job remains queued. It proves scoped applicability and the style/capture controls only, not integration acceptance or a WebKit cause.

## WebKit evidence blocker

The latest read-only Actions receipt still identifies PR #160 candidate SHA `34daf42a174e0e5bccaf9e90be41262a026207b6`, run `47696132753`, job `146229416807`, annotation `webkit-390-0 /` → `Background PNG must be opaque`, `254 !== 255`. Its WebKit artifact remains listed and unexpired as ID `16007337856` (148,754,034 bytes); the main WebKit PASS control is a different revision/run, artifact `16127363414` (94,167,462 bytes), so it is not a paired capture. The GitHub API exposes only metadata for these artifacts here. Their ZIP delivery redirects to `productionresultssa13.blob.core.windows.net`, outside this sandbox's outbound allowlist; an earlier download attempt was blocked. Per instruction, I did not retry it.

Since that earlier failure, MAX advanced #160 to integration head `6526f11db8fbbffee32853c97d9093eb64c0c360`. Its distinct WebKit job [147298625554](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/48014034892/job/147298625554) **passed** in run `48014034892`; artifact metadata lists `16148394244` (152,077,522 bytes). This is useful actual-engine PASS evidence for `6526f11`, not the missing failing frame or a paired rerun. That head lacks the SPECTRUM inspector/capture package, so the pass did not exercise it. After the PR advanced, CI run `48014034892` attempt 2 was cancelled, including Native iOS retry job `147570332001`; Gitleaks run `48096590780` failed on `6526f11`. Runs for `12ff898` (`48107577122`, `48107576977`, `48107565525`) and `bc61ff3` (`48114489480`, `48114489526`, `48114480553`) were cancelled when MAX advanced again. Current head `45284b9` includes AXIOM article-evidence and PULSE Save-Data experience changes, but no contrast-capture delta. At the latest status read, CI run `48119193180` was not complete: Windows actual-AT and JavaScript/Actions/Python CodeQL had passed; app-shell and Native iOS Safari were in progress; axe, macOS actual-AT, Swift CodeQL, and Chromium/Firefox/WebKit contrast remained queued. Dynamic PR run `48119179603` passed. Gitleaks `48119193150` failed; its check annotation names one `generic-api-key` finding at `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md:35` in historical commit `04320a223ef2`, with the value omitted. The Actions log was not retrievable (EOF), so this note does not classify the finding as a real credential or false positive; it needs owner verification. The Vercel check also failed with a build-rate-limit status. PR merge state remains `BLOCKED`. The new product changes may alter runtime page behavior; no WebKit result for `45284b9` was available. These receipts do not explain why `34daf42a` had an alpha-254 pixel.

There is a second, independent evidence gap: on the failing candidate code path, the opacity assertion throws before the failed frame's later PNG writes. The existing failure receipt therefore has no actual failed PNG/manifest to inspect. This branch's preservation patch is designed to capture the bytes before asserting, but has not been integrated or run in WebKit. A real diagnosis needs an authorized holder to provide the actual failed PNG plus context/manifest and a same-route/viewport main control through an approved transfer, or MAX to arrange an actual WebKit run with the strict preservation patch on the authorized integration head. No Chromium/synthetic output substitutes for that evidence.

## MAX handoff

Apply/reconcile this package on the authorized integration tree, preserve any later exact-head changes, and run the required gates on that resulting exact head. The SPECTRUM patch does not diagnose the real `254 !== 255` pixel: the actual failed WebKit capture remains required for that.

After transferring the compressed patch into the integration checkout, validate with `gzip -dc docs/61-AUDIT-EVIDENCE/spectrum-strict-capture-34daf42a.patch.gz | git apply --check -`; after MAX reconciles the tree, apply with `gzip -dc docs/61-AUDIT-EVIDENCE/spectrum-strict-capture-34daf42a.patch.gz | git apply -`.

## Read-only peer screen and synchronization note

- PR #172 is OPEN/BLOCKED at exact HEAD `e7756530b797d471712262d192a736dff3d5ef5b`. Its [`scripts/lib/contrast-pixels.mjs:39–40`](https://github.com/FedorMilovanov/DeepMovieReview/blob/e7756530b797d471712262d192a736dff3d5ef5b/scripts/lib/contrast-pixels.mjs#L39-L40) accepts `alpha >= 254`. A direct one-pixel RGBA `[0,0,0,254]` call against that exact module returned normally (`minimum: 21`, `pixels: 1`); the adjacent `style-contract` test has no alpha-254 rejection control. The primary and verification capture paths feed the saved PNGs to this helper. By contrast, current #160 HEAD `45284b9d2539fff0a3e2b5881707955b6de258e4` asserts alpha exactly `255`. This is a concrete strict-policy conflict in source, not WebKit evidence or a diagnosis of the historical pixel. A scoped report was sent to the existing #165 coordination issue in [comment 7527081793](https://github.com/FedorMilovanov/DeepMovieReview/issues/165#issuecomment-7527081793). Keep any 254 diagnostic separate from a fail-closed exact-255 gate; do not merge this tolerance into the synchronized candidate.
- Exact #172 CI run [48123150060](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/48123150060) has `Accessibility axe (three engines)` failed after its 900,000 ms budget, in flight at WebKit / 390 px / `/films/the-truman-show/making`; `app-shell` was still in progress at the status read. This is a blocker/status fact, not proof of an application defect or a green exact-head run.
- PR #174 remains OPEN/BEHIND at `516730390d8ff79c735dae6bcaf79fd487563bf2`; its audit targets old #160 SHA `34daf42a`, so it does not review current `45284b9`. PR #162 remains OPEN/DIRTY at `b0adb334dfc79f350be429d6d3dc650c30a293e6`, with MAX's stop/handoff direction still applicable; no source or ref was changed there.

This screen is intentionally limited to exact-head, reproducible findings. No peer PR or MAX ref was modified; MAX remains the sole integration owner, and the SPECTRUM portable patch and strict acceptance are unchanged.
