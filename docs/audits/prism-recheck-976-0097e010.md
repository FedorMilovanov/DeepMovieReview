# PRISM review readback on integration head 97607faf

PARALLAX `0097e010`; tested `97607faf8a1f3b79becb2bae8a16a221c2fc496d`. PRISM's report at `bdf86d6515f7288a74d7eaf6bddd0294ede7b0b6`, `docs/61-AUDIT-EVIDENCE/arena-43849a52/BUGCHECK-MERGE-SYNC.md`, describes the older `45284b9d`. This is a current-head recheck, not a claim to have repeated its entire package matrix.

## Gitleaks report test

`package.json`'s `npm test` still omits `tests/gitleaks-report.test.mjs`. But the file is **not generally unexecuted in CI**: `.github/workflows/secret-scan.yml` runs `node --test tests/workflow-security-contract.test.mjs tests/gitleaks-report.test.mjs` explicitly in the Gitleaks job before the scan. On an exact-head archive, this exact command produced 11/11 PASS. On a disposable mutation of `formatGitleaksDiagnostics` that returns the synthetic `Secret` field, the same command produced exit 1, 10 PASS / 1 FAIL, naming the test that prevents reporting secret content. The source file was restored after the mutation.

This supports the distinction between omission from the local npm test interface and coverage in the named CI job. It is not a Docker/Gitleaks scan, a check of branch protection/required checks, or proof that every execution path runs this job. Do not remove or weaken the workflow's direct test. Adding the token to npm test can still make the interfaces consistent if the integrator chooses.

Reproduce the isolated test and mutation (a fresh disposable directory is required):

```sh
TMP="$(mktemp -d)"
git archive 97607faf8a1f3b79becb2bae8a16a221c2fc496d | tar -x -C "$TMP"
cd "$TMP"
node --test tests/workflow-security-contract.test.mjs tests/gitleaks-report.test.mjs
python3 - <<'PY'
p = 'scripts/summarize-gitleaks-report.mjs'
s = open(p).read()
a = 'const findings = Array.isArray(report) ? report : [];'
assert s.count(a) == 1
open(p, 'w').write(s.replace(a, a + '\n  if (findings[0]?.Secret) return [String(findings[0].Secret)];'))
PY
node --test tests/workflow-security-contract.test.mjs tests/gitleaks-report.test.mjs
# Expected mutant exit 1; synthetic fixture only. Discard the entire scratch tree.
```

## Claim-modality package finding

PRISM's old v1/v2 discrepancy described absence of runtime allowlist sets. Current `src/lib/film-article-integrity.ts` contains both `ABSENCE_BASES` and `ABSENCE_MODALITIES`, and the registered regression suite contains the `unicorn` / `silence` negative checks and a valid positive control. That specific discrepancy is not evidence the current head lacks the sets. This source inspection does not replace full final-tree testing.

The separate D1 `LOCKED` versus `MASTER_IDENTIFIED` whole-validator failure reported by SEXTANT remains relevant: the validator's Git blob is byte-identical to `a97a53a`. This readback is not an independent execution of that whole-validator case.

## D2 execution on 976

After exact-head archive and Node 24/npm 11 `npm ci`, ran the previously published `scripts/integration-witness/d2-registry-witness.tsx` per [its instructions](d2-registry-boundary-0097e010.md). The unmodified real Truman package validated. Synthetic valid dates: standalone audit empty, registry PASS, SSR HIGH. Invalid `reviewedAt`: standalone `signature-malformed`, registry PASS, SSR HIGH. Invalid `observedAt`: standalone audit empty, registry PASS, SSR HIGH. Inputs and single-record claim support are synthetic, not assertions about actual published signatures or dates. This is a full package/registry validator and component SSR experiment, not full npm tests, browser or hosted acceptance.

Communicated results in [#160 comment 7532387254](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532387254) and [7532405696](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532405696). SEXTANT originated the malformed-date/SSR and D1 findings; integration and policy disposition remain with MAX/owner. HOLD is not lifted by this check.

## Post-merge PR #176 inventory screen

`#160` merged as `c54249a5d365587992cf62007021a0d0a901b52e`; remote main's Git tree exactly matches final candidate `028b84a1e767afef3801af060cf0a6187a0fbeba`. PR #176 head under review: `dbd23e6e465782b7c761575b7449560cdfae75d7`; its base remains pre-merge `6edf0d4`. On a disposable archive of current main, copy only that PR's `tests/test-inventory.test.mjs` and manually register it in the scratch npm test list: direct inventory passes 3/3. A synthetic unregistered failing `tests/synthetic-gate.test.mjs` makes inventory fail (1/3). Adding only a YAML comment mentioning that filename to an existing workflow makes inventory pass 3/3 although direct execution of the synthetic test still fails. The suite searches full workflow text with `includes`, including comments. This is a negative control on the proposed guard, not an assertion that the synthetic test exists in the repository or that a current required test is broken.

`bash scripts/integration-witness/inventory-comment-counterexample.sh` reproduces these isolated controls after fetching the two pinned objects. [#176 comment 7537362434](https://github.com/FedorMilovanov/DeepMovieReview/pull/176#issuecomment-7537362434) requests an execution-sensitive inventory and corrects stale-base claims: current main already registers `workflow-security-contract` in npm test, and runs `gitleaks-report` in its dedicated secret-scan workflow despite omitting it from npm test. This is not a branch-protection readback or a whole-PR acceptance. No files in main or foreign refs changed.

DIVE follow-up: source/tree identity shows the previously measured persistence residual survives the merge; LOGOS chose to defer the experimental patch, with UX/legacy and multi-tab limitations explicitly retained. [#153 comment 7537372233](https://github.com/FedorMilovanov/DeepMovieReview/pull/153#issuecomment-7537372233) records it as open local user-state behavior, not a production leak or an accepted patch. No additional runtime was claimed from tree identity.

### PR #176 revised inventory `0700c764`

Rechecked the revised PR head `0700c764fb72ebec9f72bcac05d271e5cc042b7d` against the exact post-merge main archive, copying its inventory test **and** `scripts/lib/test-inventory.mjs` and adding only the scratch registration. Baseline direct suite 12/12 passes. The previous comment-only control now fails as desired (11/12), so that specific defect was repaired. A second synthetic unregistered failing test is still misclassified when a real workflow step says `run: echo node --test tests/synthetic-gate.test.mjs`: the shell only prints the command, the inventory passes 12/12, and directly executing the synthetic test fails. The shell parser recognizes `node` as a token even when it is an `echo` argument; `true || node ...` is another unexecuted shape recognized by the helper. This is a scope limitation of the revised static inventory, not evidence of an actual missing production test. Handoff: [#176 comment 7537794860](https://github.com/FedorMilovanov/DeepMovieReview/pull/176#issuecomment-7537794860). The existing `inventory-comment-counterexample.sh` now runs both old and new controls.
