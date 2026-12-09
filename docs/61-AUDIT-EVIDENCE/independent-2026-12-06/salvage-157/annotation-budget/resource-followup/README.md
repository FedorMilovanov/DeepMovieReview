# Resource-bounded formatter correction — supersedes ee64 portable

LUMEN #160/7527446901 §2.4 correctly found a resource regression in our own ee64 formatter: it escaped the full input before bounding it and built Array.from(message). A bounded output is not a bounded intermediate allocation. Accepted the finding publicly at #160/7531229404; previous ready patch is superseded, not silently still recommended.

## Correction / integration

`a97-bounded-resource-budget.patch` is the COMPLETE replacement two-file portable against exact current canonical `a97a53ade7fc445fca4d8206b660c6141e7850c0`, not an extra patch to layer after the old bc61 budget portable. Apply this one instead of the old patch. No runner, dependency, lockfile, workflow or product path changes. MAX sole integrator. A fresh three-file partial archive (reporter, helper, tests) of a97 accepted git apply --check and actual apply; replay 14/14 PASS. This does not certify full suite or hosted behavior.

Only inputs of at most 4096 UTF-16 units are encoded whole to preserve exact short behavior. Longer strings cannot fit the UTF-8 command budget and go directly to bounded head/tail traversal. Head uses codePointAt; tail recognizes surrogate pairs before slicing. Both stop on the emitted-byte budget, preserve complete Unicode code points and escape tokens, and allocate only bounded endpoint strings. No whole-message encoded string or code-point array. 200 deterministic ASCII/escape/Cyrillic/emoji comparisons against ee64 output are byte-exact (`equivalence.json`).

## Executed evidence

- Prior ee64 reporter + new tests: **13 PASS / 1 FAIL**. New real CLI subprocess uses 32 MiB malformed ASCII JSON under `--max-old-space-size=128`; previous reporter aborts with heap exhaustion (failure captured in before.log). No broad success inferred from source regex.
- Corrected reporter: **14/14 PASS** including limited-heap control, all original escaped-byte/Unicode/head-tail/short controls. Fresh exact-a97 touched-file patch replay **14/14 PASS**.
- Fresh owned policy install + eslint/oxlint PASS. Full npm test/build/browser/AT/native/hosted not rerun. All logs are local evidence.
- Initial 32 MiB fixture with a final emoji failed even on corrected code under 128 MiB heap: V8's two-byte whole-string representation/input parsing consumes additional memory. Changed the resource control to ASCII; retained separate Unicode controls. This is disclosed, not a claim of arbitrary-size Unicode log safety. `readFileSync`/JSON.parse still consume input-sized memory; the fix bounds **formatter-owned** extra allocation, not the entire CLI's input memory. LUMEN's original 128 MiB benchmark is not claimed repeated here.

Scratch memory failures ran outside repository; A/B negative control disabled core dumps. Replay logs retain the exact test verdicts; log trailing whitespace normalized. Output remains <=4096 escaped UTF-8 bytes including workflow prefix/excluding stdout newline. No audit verdict or evidence failure weakened.

Reproduction: Node24 `node --test tests/interrupted-reader-diagnostics.test.mjs`; A/B set DMR_DIAGNOSTIC_SCRIPT to archived ee64 reporter with its real helper. CLI child inherits current Node and limits only its own heap. Do not substitute fake fs or workflow escaping.

## Closed-scope readiness on stabilization head 97607faf

Exact #160 head remained `97607faf8a1f3b79becb2bae8a16a221c2fc496d` at this check. Reporter, helper and original test file are byte-identical from a97 to 976 (`canonical-976-scope.json`). The **same replacement patch**, SHA256 `106dc664cb18eec71f9ffad07aaccaa7af31b421ec7094496894b56b60236365`, applies with git apply --check and actual apply on a fresh partial archive; CLI **14/14 PASS**, including limited-heap input (`canonical-976-replay.log`). No new patch variant, manifest edit, or claim of full-tree acceptance. It is ready for explicit integrator adoption/deferral, NOT already integrated. Current docs/116 §14 has no disposition for this replacement; requested one in that existing matrix rather than opening another delivery list.

## Executed post-merge recheck (not just tree equality)

On exact main `c54249a5d365587992cf62007021a0d0a901b52e`, real local Node24 execution of the three original suites (evidence-transfer, interrupted-reader diagnostics, ledger-status) gives **29/29 PASS**. Against the immutable main reporter, our expanded 14 diagnostic cases give **7 PASS / 7 FAIL**, exit1: seven escaped-byte cases remain red. This confirms a synthetic diagnostic boundary defect, not a newly observed failed production audit. Applying the **same existing** two-file resource replacement to the scratch main fixture passes git apply --check and actual apply; rerun of the three suites is **39/39 PASS**. No new patch variant. Patched reporter/test bytes equal owned implementation. Full logs/receipt under `main-recheck/`.

Context correction before retaining these results: transport tests invoke some CLI paths from process.cwd() and read git rev-parse HEAD. Initial launch from owned root therefore mixed main imported modules with owned CLI context, and launch from a plain archive failed two tests because no Git repository existed. Those results are NOT presented as exact-main PASS. Configured isolated fixture metadata with detached HEAD naming exact main and read-only object alternates to existing object store, verified git cat-file recognizes HEAD, restored baseline sources from exact Git object, ran 29/29 from fixture cwd, then applied replacement and ran 39/39. A first metadata setup mistakenly pointed alternates back into fixture and failed source restoration; fixed before final runs. No branch, Git object, root checkout or main ref created/changed by this fixture setup.

Observed results only: original tracked tests pass; expanded synthetic budget cases fail; replacement fixes these cases without breaking the selected transport/status suites. No full npm/build/browser/native/hosted or deployment claim. Tests themselves use a simulated Checks API, not real evidence publication. This is delivery evidence for existing adopt/defer decision, not permission to open a new integration PR or change main.
