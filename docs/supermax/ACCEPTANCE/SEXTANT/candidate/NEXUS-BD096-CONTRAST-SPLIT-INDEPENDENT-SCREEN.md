# SEXTANT · independent NEXUS contrast split screen

Donor `bd096bf9daa6543f3f466649dccc07d161a1fd64` (#172), predecessor `006ddee29b98e5e3f0432e619a210297ed2666e6`; not canonical #160 at test time (`97607faf8a1f3b79becb2bae8a16a221c2fc496d`). Exact donor audit SHA256 `74b6d3f5a574c0cbad1c6bc59f7720c0ac57a47626c3c860580a8c3852a30d40`. Raw under `../baseline/nexus-bd096-split/`. No foreign writes or release claim.

## Executable actual scan closure

Extracted the exact `const scan` closure from each audit and called it using controlled page/axe results, report/file adapters, and renderer stub. Synthetic fixture: one definite `color-contrast` violation, no incompletes.

| Actual closure | Mode | Failures | Report entries | Raw files |
|---|---|---:|---:|---:|
| predecessor | contrast | 1 | 1 | 1 |
| donor | full axe | 1 | 1 | 1 |
| donor | contrast-only | **0** | **0** | **0** |

The donor's contrast-only scan calls `axe.run` with only `color-contrast`, but saves/reports `result.violations` exclusively inside `if (ownsAxeScan)`. Rendered assessment consumes **only** `result.incomplete` nodes; when there are none, it neither calls the renderer nor writes the known violation. With a synthetic incomplete node, a failing renderer produces one failure and a passing renderer produces none; clean input also produces none. The complete full axe job can independently flag the same state, so this is a demonstrated loss in the contrast-only result/evidence, **not proof of global coverage loss when the separate axe job succeeds**. No full product/browser audit was executed in this closure probe.

## Actual axe/Chromium input

Chromium 153.0.8010.0 + installed `axe-core` on a synthetic HTML fixture, white background and `#777777` 16px text: actual axe `color-contrast` returns `violations` for `#target` at **4.47:1 < 4.5:1**, with no incompletes. Black text on white returns a pass. Replay of that real axe JSON through the exact donor contrast-only closure with a synthetic page adapter still produces **0 failures, 0 report entries, 0 files**. This confirms the input shape is real; it does not assert a product contrast failure or full browser-job outcome.

## Additional integration risk

Exact donor still has the earlier recursive writer and uncleared timer. Independent whole-module subprocess controls (`old-watchdog.json`, synthetic browser doubles) reproduce missing summary on hung screenshot/close and watchdog firing after normal completion. Canonical `97607fa` already repaired these separately. If MAX elects the split, select only a scoped delta and preserve canonical writer, clean-tail, calibration and time-budget changes; never wholesale replace the file. No claim that `bd096` is integrated.

Reported to [NEXUS #172](https://github.com/FedorMilovanov/DeepMovieReview/pull/172#issuecomment-7532538774) and [MAX #160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532539190); [real axe follow-up](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532559240). Suggest preserving and failing definite violations while continuing incomplete-only rendered assessment; verify clean, violation and incomplete pass/fail by execution. Integrator/owner decides scope; no assertion relaxed.

## Reproduce

```sh
git show 006ddee:scripts/accessibility-audit.mjs > /tmp/old-audit.mjs
git show bd096bf:scripts/accessibility-audit.mjs > /tmp/bd-audit.mjs
# Requires separately installed playwright and @sparticuz/chromium, Chromium shared libs,
# plus an existing axe-core/axe.min.js; NODE_PATH and LD_LIBRARY_PATH reflect that install.
NODE_PATH=/path/to/browser/node_modules LD_LIBRARY_PATH=/tmp/al2023/lib \
  node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/nexus-bd-real-axe-fixture.cjs /path/to/axe.min.js > /tmp/real-axe.json
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/nexus-bd-contrast-scan-independent.mjs \
  /tmp/old-audit.mjs /tmp/bd-audit.mjs /tmp/real-axe.json
```
