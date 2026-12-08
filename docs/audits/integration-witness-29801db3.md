# Integration witness — security and locked-test preservation

**Scope:** an independently reproduced integration-risk package, not a merge resolution, product acceptance, or release approval. Arena token `29801db3`; assigned local ref `arena/29801db3-deepmoviereview`. Checked 2026-12-08 (UTC).

## Exact inputs and current integration state

- Current `main`: `6edf0d4a2052202238e9779010a1452893c24b39`.
- Open PR #160: base `4fc661bfb564318bee37c0df771a5e32c9069dd6`, head `34daf42a174e0e5bccaf9e90be41262a026207b6`; merge base is the stated base. At the final read, GitHub reported `mergeable=false`, `mergeable_state=dirty`; `main` is one commit ahead and #160 is 356 commits ahead.
- The assigned remote ref did not exist at the pre-write read. The separate `arena/b6938c4d-deepmoviereview` ref was at `85959ef62961147756540c9d1a037d14485e2c35` then, and advanced during this session to `ec897393c02fbe7a9ce1a42fb2a2de7835130e3f` (parent `85959ef…`). I fetched the new tip into `FETCH_HEAD` only; I did not update or check out that branch. No open PR was associated with the observed `ec897393` head at the read. Its existence/ancestry does not establish ownership or acceptance.
- Simulated, without checking out or updating any ref: `git merge-tree --write-tree --messages 6edf0d4a 34daf42a`. It returned four conflict paths: `.github/workflows/secret-scan.yml`, `.gitleaks.toml` (add/add), `tests/lint-toolchain.test.mjs`, and `tests/workflow-security-contract.test.mjs`. The simulation's auto-merged `package.json` and lockfile are not a resolved integration tree.

## Independently verified integration risks

The historical `85959ef` tree and the later `ec897393` tree need to be distinguished. `ec897393` is a real improvement to the lock/test state, but it does not yet meet the accepted security contract or provide every direct dependency its evidence workflow uses.

1. **The Gitleaks contract still differs at current AXIOM tip `ec897393`.** `main` limits the `generic-api-key` exception with `condition = "AND"`, one exact commit, one anchored occurrence-audit path, and one rule. Both `85959ef` and `ec897393` omit the commit restriction and broaden the path to `.capture/gm-02/.*/occurrence-audit.json`. The exception can therefore suppress more matching files/commits than the measured false positive from `6b48feafe45628957424826bc30892f76b3abfb3`. The current main contract independently rejects `ec897393`; removing the commit pin or widening the path in separate temp mutations each fails the same accepted contract.
2. **The declared full-history scan still lacks the checkout-depth contract.** The AXIOM workflow asks Gitleaks to scan `--all --full-history --sparse` but omits `fetch-depth: 0`, required by the accepted main contract. The current main contract rejects this. I did not run the pinned Gitleaks image, so this is a workflow-contract defect, not a measured scanner output.
3. **The accepted diagnostic contract is still different.** Main's scan runs the JSON report tests and bounded/sanitized summarizer contract. The AXIOM workflow uses inline SARIF handling and does not run `tests/gitleaks-report.test.mjs`; main's contract rejects the difference. This is not evidence of a secret leak—the workflow uses `--redact`—but it is not the currently accepted diagnostics implementation.
4. **The initial AXIOM merge commit had a broken package pair; `ec897393` corrects that specific defect.** At `85959ef`, a root-entry comparison found `motion` 14.9.0 vs lock 14.9.1, `@next/eslint-plugin-next` 16.4.3 vs 16.4.5, `typescript-eslint` 8.72.2 vs 8.72.1, and `esbuild` 0.25.10 only in the lock. An isolated `npm ci --dry-run --ignore-scripts --no-audit --no-fund` failed on that exact pair. At `ec897393`, root manifest/lock entries agree and the same dry-run passes. The direct merge-tree auto-merged pair also passes the dry-run. Environment: Node 22.22.3 / npm 10.9.8; package-only fixtures omitted the repo `.npmrc`, so the pass emitted an engine warning against the declared Node 24.x. No `node_modules` was created and no lifecycle script ran; this is lock-consistency evidence, not install/lifecycle acceptance.
5. **The missing candidate test invocations were restored in `ec897393`.** `85959ef` omitted `tests/lock-libc.test.mjs` and `tests/brand-name.test.mjs` from `npm test`; `ec897393` invokes both again, and both test files match #160 byte-for-byte. The current lock carries 36 libc fields. I ran the actual libc guard from a temporary copy: 3/3 pass; deleting `@next/swc-linux-x64-gnu.libc` fails and names the binding. This proves the gate detects that mutation—not a current runtime/libc failure or full test-suite acceptance.
6. **A direct dependency is missing from current `ec897393`'s study-evidence harness.** Its manifest and lock contain no `esbuild`, but `scripts/loop-src-regression.mjs` imports `{ build } from "esbuild"`; `.github/workflows/study-evidence.yml` runs that script after its clean `npm ci` step. I verified the exact manifest, lock, script, and workflow at `ec897393`. Thus the locked tree does not supply the imported package; the study-evidence step is expected to fail module resolution after a clean install. I did not run a Node 24 clean install or that browser harness here, so this is a source/lock dependency witness, not a runtime reproduction.

## Reproduction artifact and results

From the repository root, with the exact input Git objects available (fetch only if missing):

```sh
git fetch --no-tags origin refs/heads/main refs/heads/arena/79915da1-deepmoviereview refs/heads/arena/b6938c4d-deepmoviereview
node scripts/integration-witness/security-reconcile.mjs
```

The default witness uses Git, Node built-ins, and temporary directories. It re-runs the unresolved direct merge-tree experiment; checks root manifest/lock agreement and test invocations across #160, the direct auto-merge, historical `85959ef`, and observed AXIOM tip `ec897393`; checks the missing `esbuild` import against the current manifest/lock/workflow; executes main's exact security-contract/report tests and AXIOM's own workflow contract against isolated snapshots; and runs the actual libc guard with positive and negative controls. It cleans its temporary fixtures. `git merge-tree --write-tree` may leave unreachable objects in `.git`; it does not move a branch, index, or checkout.

To also repeat the package-manager comparison, with npm and access to `registry.npmjs.org`:

```sh
node scripts/integration-witness/security-reconcile.mjs --npm-ci-dry-run
```

This optional mode checks the historical `85959ef` pair (expected failure), current `ec897393`, and the direct auto-merged pair (expected pass) in temporary package-only directories. It uses a temporary npm cache, pins the registry host, asserts no `node_modules` directory is created, and does not run lifecycle scripts or perform an install.

Observed results on these exact snapshots:

- main security + report tests: **9/9 pass**;
- current AXIOM `ec897393` own workflow contract: **6/6 pass**; main's contract against the same current AXIOM files fails **3** checks (full-history checkout, narrow suppression, bounded diagnostic contract);
- each suppression negative control fails the expected main contract;
- current libc guard: **3/3 pass**; deleting one field fails as expected;
- optional npm dry-run: historical `85959ef` fails lock validation; current `ec897393` and the direct merge-tree package pair pass under the recorded Node 22/npm 10 environment, with the noted engine warning.

## Integration recommendation and limits

The direct merge-tree remains a transparent baseline: it exposes the four conflicts and retains a consistent auto-merged manifest/lock pair plus both #160 guard invocations. The later `ec897393` merge commit has repaired its initial manifest/lock and test-invocation defects, so those historical findings should not be repeated as current failures. However, its exact security workflow/config still fails main's contract, and the study-evidence workflow uses an unlisted `esbuild` dependency. #160's package declares pinned `esbuild` 0.25.10 and `allowScripts.esbuild = false` under the repository's strict allow-scripts policy; preserve that fail-closed intent when repairing the missing dependency. Do not select either whole tree without a deliberate reconcile: take the accepted main security-scan config/workflow/test contract; preserve the current/candidate locked dependency and test semantics; restore and review the direct esbuild dependency plus its deny-by-default lifecycle policy before expecting the study-evidence job to run; then execute the exact candidate's relevant and release gates. The lint-toolchain conflict still merits positive/negative-control review against the locked version, not a stale `8.72.1` assertion or manual lock edits.

The source-level `"token"` rename and the policy question about scanning `--all` versus a narrower history remain separate owner decisions in [issue #169](https://github.com/FedorMilovanov/DeepMovieReview/issues/169); this witness changes neither. Exact-head runtime findings in [issue #174](https://github.com/FedorMilovanov/DeepMovieReview/issues/174) (Save-Data media requests and reader observer/focus behavior) remain outside this package and should be selectively reconciled and revalidated on the eventual candidate. No film registry/evidence, spoiler, PDF, editorial, UI, or product behavior files were changed.

**Still unproven:** no complete reconciled tree was built or accepted; no actual clean install or Node 24 run was performed here (only package-manager dry-runs); no pinned Gitleaks scan, product regression/lint/typecheck/build, browser/accessibility pass, or full CI was run here. PR #160 remains at `34daf42` with `mergeable=false/dirty`; its recorded `Native iOS Safari` and `Rendered contrast (webkit)` checks fail. Other green checks are historical evidence on `34daf42`, not on a newly reconciled candidate. The repository's exact-head release gates remain in force. No UI or product-data files were changed.
