# #160 reconciliation: exact-tree gate preservation witness

**Scope:** self-verified research, not an integration candidate, security certification or release approval. Arena ID `0097e010`, ref `arena/0097e010-deepmoviereview`. Source checkout BASE/main `6edf0d4a2052202238e9779010a1452893c24b39`; #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`; common ancestor `4fc661bfb564318bee37c0df771a5e32c9069dd6`. AXIOM experiment `85959ef62961147756540c9d1a037d14485e2c35` (historical commit, not presumed current ref). Remote main and #160 HEAD checked on 2026-12-08. No inference about who currently controls #160 follows from branch existence.

## Most consequential independent observation

Two different hypotheses for a green-looking reconciliation: **H1** only text conflicts remain; **H2** a clean Git merge or green historical tests can conceal a broken package/test contract. Distinguishing experiment: use the exact package manifests and locks, with a clean isolated npm dry-run for both parents, automatic merge tree, and AXIOM; then separately execute the real candidate libc guard with a positive lock and targeted mutation.

`git merge-tree --write-tree 6edf0d4a 34daf42a` reports four unmerged paths (`secret-scan.yml`, `.gitleaks.toml`, `lint-toolchain.test.mjs`, `workflow-security-contract.test.mjs`). Its automatically merged portions, including manifest/lock, are represented by tree `7222cea395a70751b63618a72108af06828567c0`; that tree contains conflict markers and is **not** a usable merge or security resolution.

In separate empty temp directories, using Node **24.23.0**, npm **11.21.3**, the exact committed `package.json`, `package-lock.json`, `.npmrc`, and `npm ci --dry-run --ignore-scripts --no-audit --no-fund`:

| Pair | Exit | Scope |
|---|---:|---|
| main | 0 | dry-run only |
| #160 | 0 | dry-run only |
| automatic merge tree | 0 | package pair only; other paths still conflicted |
| AXIOM `85959ef` | 1 | manifest/lock out of sync |

AXIOM errors include `@next/eslint-plugin-next` lock 16.4.5 vs manifest 16.4.3, `motion` 14.9.1 vs 14.9.0, and `typescript-eslint` 8.72.1 vs 8.72.2, plus transitive discrepancies. A non-dry `npm ci --ignore-scripts` independently returned EUSAGE too. The flag suppresses lifecycle execution, so this only tests npm's manifest/lock validation, **not** the project's lifecycle security gate. This contradicts treating that exact tree as having a reproducible locked install; it does not determine what was installed in any previous reported run. Do not infer product security from these three examples or solve this with an unreviewed `npm install`.

Additional regression: the AXIOM manifest retained `tests/lock-libc.test.mjs` and `tests/brand-name.test.mjs` as files but removed both from the explicit `npm test` command present at #160. CI's app-shell invokes `npm test`. The lock still has 36 libc fields; current content passes the actual libc guard. Deleting the `@next/swc-linux-x64-gnu` libc field in a temporary copy fails that guard and names the binding. Thus the guard is sensitive, yet its invocation is lost. This demonstrates a gap in future detection, not a current libc failure or a proven runtime outage. The brand guard runs the retired-brand source check; its omission is not evidence of current brand contamination. Other workflows may run individual checks; no exhaustive workflow inventory was performed. The candidate also directly declares esbuild for `scripts/loop-src-regression.mjs`; AXIOM drops the direct dependency and allowScripts denial. Do not conclude the script works after a clean install from a stale lock entry; it was not run here.

Reproduce the actual positive/negative witness after fetching both commits:

```sh
node scripts/integration-witness/gate-preservation.mjs
```

It writes only to an OS temporary directory and uses Git objects, not the current manifest. It asserts the two explicit test tokens, executes the actual #160 guard against the AXIOM lock, then removes one field and requires exit 1 mentioning the binding. It deliberately does not parse arbitrary shell syntax, inspect all workflows, validate package supply-chain integrity, or establish the release status. Missing objects or different inputs fail closed. This is a historical experiment, not a general gate.

## Surgical path comparison

* **Direct integration (preferred starting experiment):** merge #160 and current main in an isolated worktree; preserve both parent histories, explicitly resolve the four conflicts, and retain the **auto-merged** manifest/lock pair only after clean locked-install and audit validation. The auto-merged package pair passed the limited dry-run above and retains the two explicit candidate tests. Merge success does not establish route safety: separately verify #173's request-time films visibility, stills cache/opt-out and public/preview payload behavior, and #160's reader, UI, spoiler and audit semantics on the final tree. For secret scanning, retain #173's commit/path/rule AND allowlist and bounded diagnostics; reconcile rather than drop candidate's useful test coverage. Inspect CI's automatically merged smoke steps as well. Do not accept a whole side without comparing both contracts.
* **Selective port of #173 onto #160:** only 13 paths changed from the common ancestor to main, but one commit can touch shared workflows, tests, lock and request boundaries. A selective reconstruction can be smaller to review, but risks silent omission and lacks main ancestry unless a subsequent real merge records it; track every hunk and run the same final-tree checks. Conversely cherry-picking a merge commit needs an explicit parent choice and is not a substitute for a checked two-parent merge. Neither approach authorizes updating #160 here.
* **Do not wholesale adopt `85959ef`** merely because both ancestors are present and GitHub can merge it. It has the concrete package/test regressions above, and includes other AXIOM work; review any useful fixes separately against their current owners. Preserve candidate brand/libc tests, direct dependencies and deny-by-default install policy when resolving manifest/lock; use a supported npm to produce and review a consistent lock, not manual version edits.

Known evidence independently attributed, not rediscovered: AuditRepo MOVIE matrix records evidence-confidence, cross-film isolation, PDF inspection and integration lanes; PR #174 records Save-Data, focus and observer measurements; #165/#166/#167 track contrast, native iOS and reader conditions. #173 protects preview/public boundaries. These are not proof of final-tree behavior. Historical CI and claimed AXIOM checks do not certify a subsequently reconstructed tree.

## Remaining gates / ownership

The authorized integrator must confirm writer/authority before updating #160, reconcile exact current parents, then run locked install with lifecycle policy, tests including retained guards and #173 positive/negative security controls, typecheck, lint, preview and clean public builds/smokes, browser/accessibility and independent visual/AT checks, security/dependency scans and current-head CI. Release remains HOLD until applicable project acceptance and production readback. This work did not exercise browser screenshots, SSR/CSR payloads, actual film rights, visual quality, Firefox/WebKit/iOS, native AT, production, or an independent witness; no claim of their PASS. No UI changes were made.

## Exact `028b84a1`: alpha-254 contrast uncertainty

Independent cross-layer synthetic check of the integrated `scripts/lib/contrast-pixels.mjs` change: compare exact previous `1cac012b6bd7633626d1e788dd6318a3a4cc57f5` with `028b84a1e767afef3801af060cf0a6187a0fbeba` using their actual exported `rectangleContrast` and `contrast` functions. For one straight-alpha RGBA pixel `[117,117,117,254]` and foreground `[2,2,2,1]`, old rejects as nonopaque; new accepts and reports **4.503095875** (above 4.5). If that pixel represents genuine alpha 254/255 over a synthetic black underlay, its composite RGB is `[116.541176…,116.541176…,116.541176…]`, for **4.473626292** (below 4.5). Both implementations reject alpha 253 and agree on the alpha-255 positive control. The new helper discards alpha and cannot by itself distinguish genuine translucency from an opaque capture rounded to 254; the unconditional claim that real translucency must be <=253 is false.

Reproduce with `node scripts/integration-witness/contrast-alpha-254-counterexample.mjs` after fetching both named Git objects. This tests a deliberately synthetic pixel and possible black underlay: it does not establish the provenance of real WebKit alpha 254, a current product violation, browser behavior or hosted acceptance. SPECTRUM owns the capture and strict-opacity policy; [#7536708691](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7536708691) requests their calibration/decision while preserving raw frames. No patch to the candidate, thresholds or foreign refs was made.
