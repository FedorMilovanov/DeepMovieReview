# SPECTRUM → MAX: portable strict capture-preservation package

## Identity and boundaries

- SPECTRUM source: `arena/8481a690-deepmoviereview`, base `4fc661bfb564318bee37c0df771a5e32c9069dd6`.
- Code snapshot: `044fe71c313b08947da1bd064a3ac353198115cd`.
- Exact PR #160 apply target screened: `34daf42a174e0e5bccaf9e90be41262a026207b6`.
- Patch: [`spectrum-strict-capture-34daf42a.patch`](./spectrum-strict-capture-34daf42a.patch), 77,161 bytes, SHA-256 `2b5e0f44268a2b574950d11fd82cc1e50c7fc998be69d778fb0172464368591e`.

This is a **portable delta for MAX**, not an integration commit and not permission for SPECTRUM to write to #160 or MAX’s ref. Do the canonical-ref/writer check on MAX’s lane first. The apply check was against the exact candidate SHA above, not the final main × candidate integration tree; reconcile the CI/workflow and test hunks there rather than assuming the rehearsal tree is identical.

## Included paths

- `.github/workflows/ci.yml`
- `scripts/lib/contrast-calibration.mjs`
- `scripts/lib/rendered-contrast.mjs`
- `scripts/lib/contrast-capture-inspection.mjs`
- `scripts/inspect-rendered-contrast-capture.mjs`
- `tests/style-contract.test.mjs`

The package writes the original/background PNG pair and manifest before decode/pixel assertions; preserves attempts and both verification frames before validating them; keeps alpha exactly `255` (including mixed/retry/verification paths); and has a fail-closed inspector for hashes, samples, attempts, verification frames, and incomplete manifests. It contains no near-opaque allowance or PRISM supersession policy. It deliberately excludes the optional anomaly profiler, dependency/security changes, and unrelated docs/tests.

## Portability check

Generated as a path-scoped diff from common base `4fc661b` to `044fe71`, then `git apply --check` passed against a disposable `git archive` of exact PR #160 HEAD `34daf42a174e0e5bccaf9e90be41262a026207b6`. Applied only to that temporary copy, the following five focused tests passed (5/5):

1. failed capture preserves its exact PNG pair and pixel geometry;
2. alpha remains strict across alpha-only, mixed, and opaque-leak paths;
3. both verification frames are archived before strict alpha validation;
4. CI inspects saved captures after audit failure;
5. nested capture CLI fails on invalid manifests.

Tests ran under Node 24 with the existing local `node_modules` linked into the disposable copy; no `npm ci`, full test/lint/build suite, WebKit/native run, CI run, or artifact download was performed on the assembled candidate. This proves scoped patch applicability and these focused behavioral controls only, not integration acceptance or a WebKit cause.

## WebKit evidence blocker

The latest read-only Actions receipt still identifies PR #160 candidate SHA `34daf42a174e0e5bccaf9e90be41262a026207b6`, run `47696132753`, job `146229416807`, annotation `webkit-390-0 /` → `Background PNG must be opaque`, `254 !== 255`. Its WebKit artifact remains listed and unexpired as ID `16007337856` (148,754,034 bytes); the main WebKit PASS control is a different revision/run, artifact `16127363414` (94,167,462 bytes), so it is not a paired capture. The GitHub API exposes only metadata for these artifacts here. Their ZIP delivery redirects to `productionresultssa13.blob.core.windows.net`, outside this sandbox's outbound allowlist; an earlier download attempt was blocked. Per instruction, I did not retry it.

There is a second, independent evidence gap: on the failing candidate code path, the opacity assertion throws before the failed frame's later PNG writes. The existing failure receipt therefore has no actual failed PNG/manifest to inspect. This branch's preservation patch is designed to capture the bytes before asserting, but has not been integrated or run in WebKit. A real diagnosis needs an authorized holder to provide the actual failed PNG plus context/manifest and a same-route/viewport main control through an approved transfer, or MAX to arrange an actual WebKit run with the strict preservation patch on the authorized integration head. No Chromium/synthetic output substitutes for that evidence.

## MAX handoff

Apply/reconcile this package on the authorized integration tree, preserve any later exact-head changes, and run the required gates on that resulting exact head. The SPECTRUM patch does not diagnose the real `254 !== 255` pixel: the actual failed WebKit capture remains required for that.
