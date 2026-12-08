# PROVENANCE — selective #157 salvage

**Current delivery decision: [HANDOFF.md](HANDOFF.md). Selected nine-file package ready for scoped acceptance/integration; no further detector expansion. Historical checkpoints below retain exact evidence and limits.**

## Authority and boundaries

Current assignment: #160 comments [7468327270](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7468327270), [7480185602](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7480185602), corrected oversight [7490735057](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7490735057). MAX is sole integrator and #166 owner. PROVENANCE selects and validates portable deltas in `arena/19bc778b-deepmoviereview`; no shared-ref writes, PR, merge, CI rerun, deploy or new native runtime implementation. Checkpoint 1 added reproducible engineering tools, counterexamples and one isolated source-derived diagnostic patch. Checkpoint 2 implements a narrowly adapted publisher transport delta with tests in this personal branch and exports it for exact #160. No application/visual/native runtime implementation is changed; no integration ref is written.

Personal BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`; parent delivery `1acc4ff2ef251110c810038ab772daf22a729164`. Arena session ID not exposed. This file is the current salvage ledger; the older wave report remains historical, not authorization for further independent waves.

## Exact inputs

| Input | SHA |
|---|---|
| #157 source | `577108c2418ad8088df4cb356b8bd130f9d48e6c` |
| #157 archive cutoff | `20b1cf85e4b8ab2f001e3188d40ec70d007e1e51` |
| #160 candidate | `34daf42a174e0e5bccaf9e90be41262a026207b6` |
| shared merge-base / main | `4fc661bfb564318bee37c0df771a5e32c9069dd6` |
| #162 context, not a bulk-transfer source | `b0adb334dfc79f350be429d6d3dc650c30a293e6` |

All inspected via fetched immutable objects; no branch checkout or shared-ref mutation. `inventory.py` inventories **all 231 source entries changed from common base**, including deletions, modes and binary object IDs. **95 entries exactly match #160; 136 require semantic review.** This is a full tree-entry inventory, NOT completed semantic disposition of 136 paths. Source-only path counts cannot establish useful uniqueness; replacement and deletion regressions in the much newer candidate must also be excluded. Candidate/source histories have **356 / 106 exclusive commits**. `git cherry` finds only two patch-id-equivalent source commits (`285c51b…`, `a86c670…`); 104 non-equivalent commits do not imply 104 unique features. Rename detection and possible identical-entry relocations are included, never interpreted as automatic approval.

The cutoff is not current HEAD. The three later commits are separately enumerated in `inventory.json`, including all 18 changed paths (corrected by checkpoint 4 exact diff). Their existence is not evidence of permission to continue writing after archive instructions. No late push is retroactively authorized here.

## Decisions with new checks

| Package / exact locator | Decision | Proof / limits |
|---|---|---|
| `package-lock.json`, `.gitleaks.toml`, `.github/workflows/secret-scan.yml`, `tests/lock-libc.test.mjs`, `tests/brand-name.test.mjs`, `scripts/lib/settled-requests.mjs` | **already integrated, exact tree entry** | Full blob+mode equality with #160, not filename overlap. Narrow Gitleaks config is identical; no new exception required. Source `tests/workflow-security-contract.test.mjs` omits two candidate guards: do not replace the stronger candidate tests. No fresh dependency audit claimed. |
| `scripts/lib/native-safari.mjs`, error summary only | **validated transfer, SELF-VERIFIED** | `native-diagnostic-only.patch` copies only source's final whitelisted diagnostic summary. Excludes 45→75s timeout increase. Exact candidate patch apply and byte equality to independently constructed expected file checked. A/B covers stable three-sample success, unready, changing, alternating, null input, zero samples and unchanged 45s default. Read counts, elapsed time, structured diagnostics and return values exactly agree; no arbitrary page text leaks into message. Native owner MAX decides acceptance; not a #166 fix. |
| `scripts/lib/contrast-pixels.mjs:33` | **rejected for transfer** | Real imported helper: source accepts a one-pixel alpha254 image; #160 rejects the same image. Alpha255 positive control passes both. Source compositing onto black is not the strict invariant. Source WebKit green cannot close #165; SPECTRUM owns strict diagnosis. |
| `scripts/lib/simulator-screenshot.mjs` and caller timeout increase | **rejected as a validity/freshness fix; budget change unresolved** | Both exact helpers accept the same pre-existing nine-byte non-PNG after mocked ETIMEDOUT, report recovered=true and return after one attempt. Confirms a shared older defect, not a source-only regression. No IHDR/IDAT/IEND/CRC/decode/freshness proof. 90s default / 120s caller budgets do not repair validation. Preserve stronger separately supplied screenshot package for independent selection, not blanket replacement. |
| `ios-fresh-simulator.mjs`: already-shutdown clause | **useful intent, unresolved transfer** | Source proceeds to callback after a mocked already-Shutdown error; candidate aborts. Unknown shutdown error still aborts both. Need narrow state confirmation and ownership contract before transplant; source's full helper is not accepted. Existing SEXTANT screen already identified this useful distinction; this is independently reproduced, not a novelty claim. |
| Same helper: app shutdown and deletion retries | **rejected as a whole-file transfer** | Successful source path issues app-wide `osascript ... Simulator ... quit`; fallback is unqualified `killall Simulator`. Not scoped to owned UDID/PID. Persistent delete witness issues three 120000ms commands vs candidate's one: **360000 vs 120000ms command budget**; intermediate failures lack receipts. Both paths preserve a terminal error and delete only created UDID in mocks. Warmup failure never calls native action and attempts deletion; this does not prove cleanup on macOS. |
| `probeWarmupState` | **unresolved, do not transplant whole helper** | Two sequential 15s commands can take up to 30s, despite comment 'Bounded to 15s'. Diagnostic-only probe may be useful after correcting total-budget/receipt contract. No native measurement. |
| `ios-xctest-gesture.mjs`: detached process-group shutdown | **unresolved** | Clears escalation timer on child close; close is not a proof of absence of surviving owned descendants. No real orphan-process reproduction in this checkpoint. Blanket Simulator kill is not an acceptable substitute. |
| Same helper: split build/test, sequential baselines, Connection close; native target and capture timeout increases | **unresolved, native owner MAX** | Source native job remains cancelled with failing native step. Need aggregate budget, phase receipts and actual Xcode/native run. Neither source comments nor publisher green demonstrate runtime success. |
| `evidence-publisher.mjs` | **broad source predicate rejected; narrow code subset validated/adapted, SELF-VERIFIED** | Checkpoint 2 implements only ECONNRESET/ETIMEDOUT/EAI_AGAIN (direct or cause); known HTTP status takes precedence. Six new top-level tests cover partial writes, bounded reads, nontransport exceptions, HTTP denial and integrity guards. Full source predicate fails the negative control; adapted predicate passes. See transport section below. |
| GM-02 visual/product/assets and remaining audit/witness deltas | **unresolved, preserved by exact inventory** | No binary deletion or overwrite. No source layout rollback or whole-PR transfer. `brand-explorations/*`, hero/master/OG files, replaced Hypnotic media, scripture/hero preferences, article/study/code/CSS and editorial source corrections remain explicit rows. PRISM asset/visual evidence and SEXTANT substantial-package checks required. A hash proves identity, not approved choreography or rights. |

## Exact source CI, not inherited acceptance

Fetched exact commit check runs and run jobs, saved in `source-checks.jsonl` / `source-ci-jobs.jsonl`.

- [CI 47804251272](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47804251272): **11 success / 1 cancelled** required jobs. Native iOS Safari job `146577928423`: 10:52→11:47 UTC, cancelled; native execution step failure. Do not call 12/12 or native PASS.
- [Secret scan 47804251271](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47804251271): Gitleaks success on source SHA. This does not retroactively clear the cutoff's failed scan or every other ref.
- Source contrast jobs pass with a weaker alpha predicate. That green is not transferable to strict #160.
- Accessibility evidence publisher checks are success, including ios-gesture. Their success is evidence publication, **not native scenario success**.
- #160 stays HOLD; no CI dispatched or source/candidate PR updated.

## Reproduction

Fetch the immutable inputs listed above (read-only). From repository root:

```sh
python3 docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/inventory.py > /tmp/inventory.json
# Compare to committed inventory.json; deterministic repeat was byte-identical.
mkdir -p /tmp/salvage-source /tmp/salvage-candidate /tmp/salvage-after
git archive 577108c2418ad8088df4cb356b8bd130f9d48e6c | tar -x -C /tmp/salvage-source
git archive 34daf42a174e0e5bccaf9e90be41262a026207b6 | tar -x -C /tmp/salvage-candidate
git archive 34daf42a174e0e5bccaf9e90be41262a026207b6 | tar -x -C /tmp/salvage-after
```

Use Node24 and dependencies from locked install (actual local screen reused existing node_modules via symlinks, **not a fresh source locked install**). Run `helper-screen.mjs SOURCE CANDIDATE`; apply `native-diagnostic-only.patch` with `git apply --check` then `git apply` inside AFTER; run `diagnostic-screen.mjs CANDIDATE AFTER`. Both scripts print JSON and use assertions/exit status; they do not spawn native commands. The helper-screen fixtures include corrupted/stale bytes intentionally and label acceptance as an integrity defect, not valid evidence.

`node --test tests/ios-gesture.test.mjs` on source and candidate+diagnostic: **26/26 each**. Logs preserved. Cwd was each corresponding archive; `GIT_DIR=/home/user/DeepMovieReview/.git` supplied only the suite's mocked recovery test's `git rev-parse HEAD`; fixture/Swift reads came from the archive. This is a mixed repository-metadata setup, not exact source CI reproduction. An initial missing-dependency run and archive-without-Git run failed environmentally before corrected setup; neither is a product regression. No native/macOS, full npm test, build, visual acceptance or physical-device PASS claimed here.

## Explicit residue / continuation

**Salvage NOT complete; FULL CONTEXT LOAD NOT complete.** Initial download: 650 #160 issue comments (2,914,535 body characters); refreshed count and review coverage are in `coordination-coverage.json`. All 45 #157 issue comments are now read, including previously truncated early reviews; #157 review-comment/review endpoints returned no entries. #160 history and linked #162/#165–169 discussion review remain incomplete. Latest additional oversight and AXIOM delivery do not change this assignment. Do not mistake download for review. Historical comments can be superseded and are not standalone write authority.

Continue the same assignment: read remaining relevant history/reviews and PRISM/SEXTANT evidence; semantically classify every unresolved unique package/hunk, including source changes hidden within shared paths; isolate only justified deltas with negative controls. Native work requiring macOS remains MAX/#166. Do not start another independent feature/audit wave, change another writer's ref, duplicate SPECTRUM or claim the release is ready. The inventory's 136 unresolved rows are intentionally not converted to false rejected/accepted decisions merely to finish the table.

## Checkpoint 2 — bounded publisher transport salvage, implemented and exported

Parent delivery `d2165d8b9aaca2e4f48c471f5681d7dc899cf054`. The source's useful transport-code recognition is salvaged, **not its blanket TypeError/FetchError predicate**. Personal `scripts/lib/evidence-publisher.mjs` and `tests/evidence-transfer.test.mjs` initially matched exact #160 blobs, so this adaptation needs no architecture/import rewrite. Source authorship: #157 `evidence-publisher.mjs`; PROVENANCE contribution: strict subset selection, HTTP-status precedence, six regression tests and exact-candidate evidence.

### Contract preserved

- Only direct/cause `ECONNRESET`, `ETIMEDOUT`, `EAI_AGAIN` without an integer HTTP status enter transport reconciliation. Existing HTTP 404/5xx behavior is retained; HTTP 403 wins over a nested transport code. Unknown TypeError/FetchError or permanent ENOTFOUND do not retry.
- This extends existing bounded append/read reconciliation, not the operations eligible for retry. Creation POST and final conclusion PATCH are not replayed after transport failure.
- On ambiguous append, first read twice and require identical, expected, unique annotations; resend only missing chunks. Prior annotations, final chunk order/count, bytes and SHA-256 remain mandatory. No guard or retry budget removed/raised.
- Duplicate, changed, unstable and persistently missing receipts still fail; source failure verdict remains in failure diagnostics. Publication success still does not assert that a native scenario passed.

### Evidence, not a proposed fix only

- New six-test boundary screen against unchanged exact #160 helper: **1 PASS / 5 FAIL**. Against unfiltered #157 helper: **5 PASS / 1 FAIL** (blanket exception retry). Adapted publisher suite: **22/22 PASS**.
- Three codes × direct/nested cause × none/partial/all accepted writes: **18 successful recovery scenarios**, each asserting lossless bytes and no duplicate/replayed accepted batch. Additional negative/bounded-read/POST/finalization controls are in the same six top-level tests.
- Final personal full `npm test`: **149 JS + 284 domain PASS**. Lint 0/0, typecheck PASS.
- Clean archived exact #160 + diagnostic-only patch + transport patch: **178 JS + 265 domain PASS**; lint 0/0, typecheck PASS. These candidate counts differ from the personal architecture and must not be substituted for it. Both changed transport files byte-equal personal files; patches touch disjoint helpers.
- Actual setup: Node24/npm12.2.3, modern ffmpeg/ffprobe via `/tmp/dmr-tools/bin`, existing dependencies symlinked (not a new locked install). Candidate test commands set `GIT_DIR` to the personal repository only for mocked recovery fixtures; archive code/fixtures came from exact #160. An initial ffmpeg-not-in-PATH test run failed environmentally; corrected run passed. No platform/network fault injection or real publication.

Portable package: [`transport/candidate-transport.patch`](transport/candidate-transport.patch), reproducible tests included. Apply to fresh exact #160 using `git apply --check` then `git apply`; order relative to `native-diagnostic-only.patch` is immaterial (disjoint paths). Reproduce with `node --test tests/evidence-transfer.test.mjs`, then full `npm test`, lint, typecheck. Detailed hashes, comparisons, scope/limitations: [`transport/verification.json`](transport/verification.json); raw before/source/after/full-suite logs alongside it. No build/browser/native/macOS/AT gate rerun for this tooling-only change. Independent SEXTANT acceptance is pending; MAX alone chooses actual integration.

### Additional source deltas screened and not accepted wholesale

The historical #157 handoff explicitly warned to union test inventory, not choose a side. Current source `run-regression-tests.mjs` removes four candidate suites (spoilers, evidence reliability, evidence audit, docs numbering): **reject replacement**; preserve the already-exported inventory-driven PROVENANCE runner, subject to its separate acceptance. Source `loop-src-regression.mjs` removes observed mid-fade opacity/transition controls and substitutes a fixed 400ms sleep: **reject replacement**, not evidence that its new product media is invalid. Source homepage audit restores obsolete `journalFilms`/caption checks and replaces a direct protected-article-title leak check with teaser presence: **reject replacement**; do not revert current Cover Reel contracts to obtain compatibility. These are source-level dispositions from actual diffs, not newly executed browser claims. Valuable source product/assets remain preserved and unresolved, not discarded because their audit is older.

## Checkpoint 3 — A2 caption salvage, technical validation; visual acceptance pending

Parent personal delivery `05349619eeec8161be979515e6c621cbb52e0ac0`. Resume metadata had reverted local HEAD to BASE while the worktree retained published files: all **188 published paths byte-matched remote**, were backed up, explicitly staged and verified by full tree equality before fast-forward-only recovery. No new remote writer, reset or force-push. #160 remains exact `34daf42a`; new oversight comments 7491415850/7491488468/7496089326 read. Their AXIOM/visual-pilot tasks do not expand this caption-selection package or authorize a new global gate.

**Selected source intent:** #157's A2 (owner comment `7301605379`, source handoff `7316228537`) removes presentation boilerplate, not provenance records. On exact #160 it is still missing: article figures print `Авторская иллюстрация · {block.caption}`; SceneStudy repeats `Авторская иллюстрация · не кадр фильма` and prefixes genuine still captions with `Кадр фильма ·`.

**Portable patch:** [`captions/candidate-caption-only.patch`](captions/candidate-caption-only.patch). It copies only these three visible removals from #157. Retains candidate's idempotent `accessibleImageAlt` instead of source's manually prefixed alt, all article/session/ClaimLedgerNote behavior, actual still caption/credit, sample-approximation explanation, drawing explanation, image paths/srcsets/sizes and figure IDs. No CSS/data/rights change. The personal baseline already omits the article caption and has no SceneStudy surface: adding that architecture merely to apply a patch would be wrong. The implementation is in the exported exact-candidate patch, not a claim that #160 or personal application files have been updated.

**Actual validation:**

- Fresh exact-candidate locked install with Node24/npm12.2.3: PASS (0 audit findings at install); no lifecycle-policy weakening.
- Real React SSR of every registered article illustration: **13/13**. Real SceneStudy component + actual registry/projection + actual quality-provider SSR defaults: **10 states** (each of 5 beats selected as initial beat, stills on/off). **10 spoiler-level projection cases** unchanged.
- Comparison requires **complete rendered markup equality after only the three approved removals**. Original data captions/identities/media selection retained; image alternative text, sources, credits, analysis, links and other markup cannot silently differ. Uses real compiled TSX; only the private ArticleIllustration export is instrumented in a disposable sibling file, removed in finally. No fake leaf renderers or hand-authored replacement study data.
- Negative controls: unchanged baseline, actual compiled-component mutation losing image alt, actual mutation dropping still credit all fail with the intended assertions. Sources restored in finally; clean final rerender passes. Reproducible `render-screen.mjs`, `compare-screen.mjs`, `negative-screen.mjs` are scoped forensic probes, **not a proposed project-wide visual gate**.
- Exact candidate + caption patch: **265 domain PASS**, lint 0/0, typecheck PASS, preview production build PASS. Personal lint (including probes) PASS. All **650 tracked candidate blobs** compared after validation: precisely the two selected TSX files differ; all data, assets, captions, CSS and config remain byte-identical. Fresh patch apply/check and resulting byte equality PASS.

Receipts/hashes and reproduction limits: [`captions/verification.json`](captions/verification.json), [`captions/render-comparison.json`](captions/render-comparison.json), logs alongside. For reproduction: archive exact #160 to a disposable directory; locked install there; run `render-screen.mjs ROOT BEFORE_JSON`; apply patch; run `render-screen.mjs ROOT AFTER_JSON` then `compare-screen.mjs BEFORE_JSON AFTER_JSON REPORT_JSON`; run `negative-screen.mjs ROOT BEFORE_JSON TEMP_OUTPUT_DIRECTORY` only on that disposable archive. Scripts use that archive's locked esbuild/React. Run domain/lint/typecheck/build from the archive. Negative output may contain public article prose; do not add private footage or credentials.

**Disposition: technically validated selective transfer, SELF-VERIFIED; visual acceptance unresolved.** SSR is not browser hydration, measured CLS, screenshots, keyboard/touch or screenreader output. Removing caption height intentionally changes flow; actual browser geometry/CLS and independent visual/axe review remain required before MAX accepts it. No browser/visual/native/AT PASS, combined release gate or full salvage completion claimed. Other source changes in these shared files remain explicitly excluded from this patch, not silently accepted or discarded. Remaining 136 raw differing inventory rows still require package/hunk-level completion; raw tree counts are not the semantic decision ledger.


## Checkpoint 4 — missing caption contract and post-cutoff disposition

Supersedes checkpoint 3 only for test coverage/package completeness. Its two-file caption patch needs **cutoff/candidate-caption-contract.patch** applied as a companion on exact `34daf42a`. Do not copy source tests wholesale: candidate accessibleImageAlt and manifest assertions remain intact. Before adaptation: style suite **103/104**, sole failure demands the removed figcaption. After narrow adaptation: **104 style + 6 security = 110/110**. Three actual mutation controls fail as intended (restored boilerplate, lost accessible alt, disabled default Gitleaks rules); each restores the file in finally. The initial security mutation hit a comment rather than configuration; corrected to newline-bounded assignment before retained PASS receipt.

`cutoff/candidate-security-runner.patch` adds only the existing six-test security suite to candidate npm test. The personal package command also now invokes its existing four-test security suite (4/4). This does not copy source security changes or alter workflows. Exact candidate domain 265/265, personal domain 284/284, both lint PASS, candidate typecheck PASS.

Full candidate npm test is **not green**: first archive run 173/178 because Git metadata was missing plus ffmpeg; a disposable local Git metadata repair (fetch --update-shallow, mixed reset only in /tmp archive, never session repository) leaves **177/178**, sole bundle-tools failure `spawnSync ffmpeg ENOENT`. Domain suite therefore run explicitly afterward. No fabricated ffmpeg shim, skipped guard or full-suite PASS claim. See retained logs.

`cutoff/inventory.py` regenerates exact 18-path late-tail disposition and asserts seven complete candidate blob matches plus two partial-equivalence claims. Every differing path has explicit hunk decisions; useful native shutdown/timing/AT deltas remain unresolved owner work, not generic wholesale rejection. Alpha254 and app-wide Simulator cleanup remain rejected; current reader gate is preserved. The runner addition and caption expectation are the only newly selected changes. This closes the **18-path post-cutoff disposition**, not full 231-entry semantic salvage. Earlier inventory's 19-path statement was wrong and is corrected here.

Replay order on a disposable exact candidate: captions/candidate-caption-only.patch, cutoff/candidate-caption-contract.patch, cutoff/candidate-security-runner.patch. Security test file already exists there. Run `node --test tests/style-contract.test.mjs tests/workflow-security-contract.test.mjs`; negative-controls.py defaults to /tmp/dmr-caption-contract and uses Node24 via npm. No product integration, browser/hydration/geometry/CLS/AT/native/independent acceptance; **HOLD** remains. MAX sole integrator. No other refs written.


## Checkpoint 5 — domain-library review, no product transfer

Reviewed all **15 differing src/lib paths** between exact candidate/source: [domain/README.md](domain/README.md), exact blob inventory in domain/paths.json. Real Node24 imports of exact helpers reproduce source loss of unsigned-review count and accessible-alt helper; candidate alt idempotence/non-generated behavior and both 25-combination spoiler predicates pass. Source nextSpoilerLevel passes five boundary cases but has no consumer; not landed as dead code. Preserve candidate audit/session/handover contracts and provenance; hero preference, OG image and indexing-policy conflict remain deliberate owner decisions, not rejected for filename overlap. Table distinguishes runtime witnesses from static semantic review. No new application changes. Full salvage/context review incomplete; HOLD remains.


## Checkpoint 6 — adapted interrupted diagnostics and coherent selected package

[diagnostics/README.md](diagnostics/README.md) records nine more tooling-path decisions. Implemented/exported source's useful diagnostic-path and errors-fallback delta, correcting its JSON-array projection loss. Real CLI A/B baseline 0/4, source 3/4, adapted 4/4; retained source failure specifically detects lost investigation rows. Personal related 30/30 + domain 284/284, fresh locked install/lint/typecheck PASS. No audit verdict changes.

**diagnostics/candidate-selected-cumulative.patch** is now the coherent alternative to stacking individual salvage patches: exact candidate plus selected native diagnostic message, transport, captions+contract, security suite registration and reporter adaptation, nine paths total. Fresh apply/check and byte equality PASS; fresh locked candidate install, selected 162/162 tests, lint/typecheck PASS. Package runner union resolved explicitly. No pre-salvage waves added. Full npm test not rerun and ffmpeg limitation remains; candidate iOS fixtures use personal Git metadata only, not native hardware. Publisher timeout source deltas remain unresolved, PDF old-kicker rollback rejected, logging-only deltas not represented as new coverage. HOLD/full-salvage/context limits unchanged; MAX alone integrates.


## Checkpoint 7 — four browser-audit replacements screened

[browser-screen/README.md](browser-screen/README.md) records all hunks of accessibility-audit, browser-audit, mobile-path-audit and study-evidence. Exact Git-fragment synthetic execution demonstrates missing-index-text acceptance (source 7/8 vs candidate 2/8), no-table completion despite preserved correction links (candidate rejects), and broader post-axe rendered-contrast skips (source 9/16 vs candidate 0/16). These are audit contract witnesses, not actual product/browser regressions. No new code transfer: preserve candidate journal/disclosure/table/settled-motion/print/reachability and later editorial checks. Route/selector/owner design deltas remain deliberate unresolved choices where noted. Last checkpoint's cumulative patch unchanged. Remaining reader/product/asset and context work is still incomplete; HOLD/MAX-only integration unchanged.
