# Independent engineering handoff — 2026-12-06

> **Current scope correction:** owner handoff #160/7480185602 and oversight 7490735057 assign PROVENANCE selective #157 salvage, not additional independent waves or a second integration lane. Current ongoing manifest, tested diagnostic-only transfer, rejected helpers and explicit review residue: [salvage-157/README.md](61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/README.md). Waves below remain historical deliveries; salvage and full historical-comment review are not complete. MAX is sole integrator; #160 remains HOLD.

## Identity, scope and verdict

- Session branch: `arena/19bc778b-deepmoviereview` (reliably established; no separate Arena session ID established).
- Checkout/base: `4fc661bfb564318bee37c0df771a5e32c9069dd6`.
- Integration #160: `34daf42a174e0e5bccaf9e90be41262a026207b6`, independently fetched and re-read from GitHub at the end of this pass. It **has not moved beyond the assigned checkpoint**. Its historical predecessor `9c63e19…` is not the tested baseline here.
- Canonical core read from AuditRepo main; final observed AuditRepo main: `9ac5110d8c525382d8100fcec819f5090391e227`. Operating model and resource protocol read; AuditRepo has no root `AGENTS.md` (API 404), and its projects listing has no DeepMovieReview directory. Product `AGENTS.md` and project contracts therefore supplied subject authority.
- Initial verification snapshot: all changes were local. The owner subsequently authorized publication to this personal branch only; see delivery receipt below. No competing PR, comment, merge, deployment, coordination role or MAX assignment.
- **FIX STATUS: SELF-VERIFIED local patch. NOT INDEPENDENTLY VERIFIED.**
- **AUDIT COVERAGE: substantial targeted source/domain/build/runtime audit, NOT completed FULL acceptance.** No claim that every source, historical PR, editorial passage or required browser/platform inventory has been reviewed.
- **PRODUCT RELEASE STATUS: HOLD / not released by this work.** The checked-out main and #160 remain separate trees. The integration candidate was not imported wholesale into the session branch.

## Own findings and implemented fixes

These are contract/guard defects demonstrated using isolated invalid inputs. They are **not a finding that the current film data contains the fabricated mutations**. Both original domain suites passed before the new tests (main: 169; candidate: 265).

### 1. A canonical evidence reference could carry a contradictory review scope

**Object:** `src/lib/film-package-integrity.ts`, both baselines. Its evidence loop validated canonical scene/source/timestamp references but never validated `EvidenceReviewBasis`.

**Reproduction:** clone the registered Truman package and mutate the basis of `truman-ev-daycount` to `observations = -1`, a reversed window, `anchorRelation = "outside"`, or `material = "subtitle-track"` while keeping `outcome = "seen"`. Previously no basis-specific error resulted. The article/context resolvers are deliberately not supplied in this mutation test: unrelated validation errors cannot satisfy the assertion, which requires the exact `evidence/truman-ev-daycount/basis:` prefix.

**Impact:** the publication contract did not protect the review-scope metadata from impossible counts, contradictory material/outcome, or a visual success at an unobserved second. This metadata feeds reader-facing explanations and, in #160, reliability calculation. This is an editorial-integrity risk, not a demonstrated production exploit.

**Fix:** new pure `src/lib/evidence-review-integrity.ts`, called from the canonical FilmPackage validator. It checks positive safe-integer counts, finite/nonnegative/ordered windows and observation times, count consistency, measured-runtime ceilings, material/outcome compatibility, and the actual relation of the cited second to discrete observations. An enclosing interval cannot stand in for an observed frame. No content, confidence, review signature or rights clearance is invented; an absent basis remains absent. Optional metadata is not made universally mandatory, and this structural check cannot prove the truth of a film claim.

### 2. Basis derivation silently discarded invalid times and retained a successful result

**Object:** `reviewBasis()` in `src/lib/evidence-review.ts`, identical derivation on both baselines.

**Reproduction:** `VISUAL_CONFIRMED` with one NaN frame previously produced a `seen` basis with one observation and no valid timed window. Mixed finite/NaN frames inflated the observation count relative to the retained times. An invalid anchor skipped relation checking; duplicate times counted as separate observations.

**Fix:** reject nonfinite/negative times and anchors, and duplicate nominal observation times. Preserve sorting, empty-ledger-as-unrecorded behavior, and the existing pending result for an anchor between samples. The original ledger and film records are unchanged.

### 3. Production provenance validation existed only when explicitly invoked

**Object:** `src/data/films/production-dossiers.ts`, both baselines. Neither registry initialization nor lookup invoked `validateProductionDossierRegistry()`; making-page rendering and article source resolution consumed the unchecked register.

**Reproduction:** in a fresh child process, load the authoring module, change a claim source to `nonexistent-source`, then load the real registry. Previously the registry loaded successfully. This mutation edits memory only; it never rewrites a source file.

**Fix:** validate the whole register at initialization and throw before a route/context resolver can read an invalid dossier. The regression checks the real registry entrypoint, not a separate test-only validator call.

### 4. Production fragment and URL checks did not enforce their rendered contracts

**Object:** `validateProductionDossier()` / `ProductionDossierView`.

**Reproduction:** duplicate a section ID, use another section's generated `-title` ID, or collide with `production-sources` / `source-<id>`; the old validator accepted these. The HTTPS regex also accepted `https://%`, credential-bearing URLs, backslash URL normalization and a trailing newline.

**Fix:** validate the actual rendered section/heading/source/static target namespace, require route-safe section IDs, and parse source URLs with `URL`, rejecting whitespace, backslashes, missing hosts and credentials. Existing source/provenance requirements remain intact.

### 5. Compiling a new TypeScript test did not imply executing it

**Object:** `scripts/run-regression-tests.mjs`. Main hardcoded one file; #160 hardcoded six and asked future contributors to remember the list.

**Fix:** after successful clean compilation, recursively discover every emitted test file under the compiled tests directory (recursive `.test.js` suffix), sort the inventory, reject an empty inventory, execute all entries, and retain existing failure propagation and `finally` cleanup.

**Witness:** a temporary isolated fixture substitutes only compilation, creates an already-known passing suite and an unlisted nested failing suite, then runs the actual runner. The sentinel failure must reach its caller and the owned build directory must be removed. The fixture clears inherited `NODE_TEST_CONTEXT` because it represents a fresh top-level gate, not recursive node:test execution. This is regression-test inventory coverage, **not the project's full route/platform acceptance inventory**.

## Previous work confirmed and preserved

- The #160 domain baseline independently passed **265/265**. Its achievements were not replaced by a fresh implementation or a main-only test result.
- Its checkpoint, raw app-shell PASS and raw WebKit contrast / native iOS FAIL agree with the PR description. Read-only GitHub check results are preserved in `pr160-checks.tsv`; separately named evidence checks marked success do not erase those failing workflow jobs. Those platforms were not rerun here, and their root causes were not independently established by this pass.
- #160 already contains Next 16.4.5, minimatch 11.0.10 and cross-spawn 7.1.2. Main's older lock independently reported **12 npm audit records including propagated effects**, not 12 distinct demonstrated exploits. Main was brought to those existing candidate versions; this is reused work, not a novel dependency repair in #160.
- `tests/lint-toolchain.test.mjs` is copied from exact #160. Its positive small-pattern checks and bounded-expansion refusal test are retained, not weakened to make the newer minimatch pass. Credit for that test correction belongs to previous implementers.
- The first npm 10 lock regeneration dropped native-package `libc` metadata. The diff review caught this; the metadata was restored, its original key ordering retained, and the final locked install was run with npm 12.2.3. No known libc constraint was removed.
- A fresh `npm audit` showed **0 known vulnerabilities** after synchronization (all and production-only). That confirms the registry advisory result at execution time; it does not certify application security or prove that Windows command injection was exploitable through this app.

## Experimental verification — first delivered block (`d568b1d`)

Evidence directory: [`61-AUDIT-EVIDENCE/independent-2026-12-06/`](61-AUDIT-EVIDENCE/independent-2026-12-06/).

| Check | Tree / result |
|---|---|
| New tests on original #160, before product patch | Four regressions FAIL as expected; `candidate-negative.txt`. The pure new validator itself was present to compile its direct test, but not wired into the old gate. |
| Locked install, no lifecycle bypass | Session tree; Node **24.23.0**, npm **12.2.3**; `npm ci --no-audit --no-fund` PASS with existing fail-closed policy. |
| Full `npm test` | Session tree; style contract PASS, **143/143** JS tests, **175/175** domain tests; no skipped tests in those two test runs. |
| `npm run typecheck`, `npm run lint` | Session tree PASS; lint 0 errors / 0 warnings. |
| Candidate plus portable patch | **271/271** domain tests, typecheck PASS; candidate preview production build PASS. Its full CI/browser suite was not rerun. |
| Preview production build | Session tree PASS; explicit preview content enabled and configured site origin. |
| Clean public production build | Session tree PASS after removal of owned `.next`; preview content disabled. |
| Chromium **158.0.8127.0**, 390×900 and 1440×900, reduced motion | Session preview/public builds; homepage, index, article NONE/FULL, making, methodology: HTTP 200, one main h1, no horizontal document overflow, no page errors. |
| Making-page source links | **287** links per viewport; every target resolves. Axe: 0 violations at both widths; `color-contrast` remains incomplete/manual review, NOT an accessibility acceptance PASS. |
| Public access/security smoke | Pilot fixture and Fast/Furious draft render semantic not-found at both widths; noindex labs; sitemap excludes fixture/draft/labs; public homepage not noindex; CSP `frame-ancestors 'none'` and `X-Frame-Options: DENY` preserved. |
| Patch applicability | Portable candidate patch `git apply --check` against original affected files PASS. |

No screenshot was visually reviewed in this pass; DOM geometry and axe results are not an ART/VISUAL PASS. The runtime test initially compared browser `innerText` to mixed-case not-found wording; CSS uppercasing made that scratch assertion fail. It was corrected to check semantic `textContent` and rerun successfully. No product change was justified by that instrumentation error.

### Reproduce

Use Node 24.23.0 and npm 12.2.3. The first block's exact source-file digests are in `source-sha256.json` (at `d568b1d`; excludes this report and generated outputs). The follow-up has its own current manifest in the wave2 evidence directory.

```sh
npm ci --no-audit --no-fund
npm run typecheck
npm test
npm run lint
npm audit --audit-level=info
npm audit --omit=dev --audit-level=info
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true \
  DMR_SITE_URL=https://deepwaters.example.test npm run build
# Separate clean build, only remove the generated directory owned by this run:
rm -rf .next
DMR_PREVIEW_CONTENT_ENABLED=false DMR_SITE_INDEXING_ENABLED=true \
  DMR_SITE_URL=https://deepwaters.example.test npm run build
```

FFmpeg/ffprobe were absent, not declared impossible. Temporary tools were obtained from allowed package registries: imageio-ffmpeg 0.8.2 supplied FFmpeg **9.0.2**; `@ffprobe-installer/linux-x64` supplied the 2023 `N-66595-gc2b38619c0` binary. The older npm FFmpeg installer binary failed the PTS bundle contract; using the modern FFmpeg made the unchanged contract pass. Add those binaries to PATH or use a suitable system installation. No tools or media were added to the product dependencies.

Chromium came from `@sparticuz/chromium@158.0.0`; its bundled al2023 libraries were extracted to an isolated temporary directory because libnspr4 was missing. Runtime harness source is preserved as `runtime-smoke.mjs.txt`: execute it as `.mjs` from the repo root, with its documented temporary tool paths adjusted to your installation. It starts a bounded test server, closes browser/server in `finally`, and accepts `preview` / `public`. Its output is `runtime-{mode}.json` in `.audit-local/`. It is a narrow regression witness, not the canonical browser acceptance suite.

## Integration handoff

- Main-compatible working-tree changes are the session deliverable; they do not contain #160's 290-file aggregate.
- [`candidate-34daf42.patch`](61-AUDIT-EVIDENCE/independent-2026-12-06/candidate-34daf42.patch) contains only the new domain/provenance/runner changes and tests, based on exact #160. Dependency and lint-test backports are deliberately excluded because #160 already owns them.
- The portable patch includes the new file and preserves #160-specific validator integrations, reliability functionality, UI, branding, article, and reader code. Patch check was performed against pristine affected files; the same resulting changed files were used in the isolated candidate domain/build checks.
- Do not merge main's whole tree into the candidate or overwrite its expanded validator with main's smaller version. Recheck the patch if the candidate moves.
- An independent reviewer should examine the new review-scope policy, particularly discrete-frame semantics and historical optional metadata, before integration. No human/editorial authority is inferred from structural PASS.

## Coverage limits and remaining work

Loaded/reviewed: repository entrypoint/ownership/security/readme and relevant architecture/homepage/ingest/evidence contracts; registry, promotion, article/module projection and validators; production rendering and routes; spoiler/indexing/access boundaries; package/lock/scripts/tests; workflow and current PR/issue inventories; #160 description and selected integration diff/acceptance history. Source inspection was risk-directed, not exhaustive. Historical ingest documents contain older states; code/locked-edition records were not inferred from those historical states.

Not completed: every open/closed PR delta (including the full residuals of #157/#162), all editorial prose/source truth, actual master viewing/audio, external source/live readback, rights clearance, all browser interactions, forced-colors/manual contrast, no-script/zoom/touch matrix, Firefox/WebKit, NVDA/VoiceOver, native iOS, GPU performance/Lighthouse, and final canonical inventory-driven route/platform gate on a released exact SHA. Private Drive artifacts were not searched or downloaded: they were not needed for this bounded structural fix, and no film re-verification is claimed.

Consequently **the requested FULL audit and “impeccable finished product” are not certified by this handoff**. The reusable code changes and experiments materially improve the publication gates, but #160's raw failing WebKit/native iOS jobs, owner product issues #152/#161/#154, independent acceptance and real production release/readback remain outstanding or unverified here. Existing assignments and HOLDs are unchanged. Resolve those on the actual final integration head; do not substitute this local report, test count or a synthetic evidence check for release acceptance.

## Delivery authorization and identity

Agent label: **PROVENANCE**, independent Arena coding agent (not MAX). The known
branch identifier is `19bc778b`; a separate platform Arena session ID was not exposed
and is not asserted. BASE SHA remains `4fc661bfb564318bee37c0df771a5e32c9069dd6`.

On the owner's follow-up assignment, publication is authorized **only** to
`arena/19bc778b-deepmoviereview`. Before initial publication: exact repository origin
confirmed; checkout/base confirmed; personal remote ref absent; no associated PR
returned for all states; remote main still equals BASE. Changes staged by explicit
owned paths, not a blanket add. The first publication packages this report, code,
portable candidate patch and reproducible evidence. Exact push/readback receipt is
reported separately after the server confirms its SHA; no release status changes.


## Delivered continuation — clock-locator gate (second block)

### First publication receipt

First commit: `d568b1dd0a7b2e491815ad623724355221922ea0`.
GitHub: https://github.com/FedorMilovanov/DeepMovieReview/commit/d568b1dd0a7b2e491815ad623724355221922ea0

The push created only the assigned personal remote branch. Both `git ls-remote`
and GitHub `git/ref/heads/arena/19bc778b-deepmoviereview` returned the exact local
commit afterward. No PR was created. GitHub's push banner about vulnerabilities
on the **default branch** is not the npm audit result of this personal branch.

### New own finding and root cause

`src/lib/film-article-integrity.ts` used a two-field clock regex with colon
boundaries. Those boundaries prevent it from matching either pair inside a
three-field clock. Consequently **the app's own `formatTimecode(1234)` result,
00:20:34, bypassed the authored-prose gate**. This was reproduced on the first
published commit, not inferred from a comment. Production-dossier validation had
a related but distinct gap: it recognized only decimal master seconds and
accepted both two- and three-field clocks in paragraphs and claim text.

Expected: prose timecodes must use linked evidence/timeline records, not an
unlinked number that looks measured. Actual: changing notation bypassed that
requirement. This is a latent editorial-integrity contract defect (medium
priority), **not evidence of a wrong existing production timestamp**.

Added the shared lexical helper `src/lib/clock-reading.ts`, used by both
validators. It recognizes complete two-/three-field clocks and optional decimal
fractions before applying boundaries. This is not a timecode parser, master
measurement or evidence verifier. The existing decimal-master-second rule in
production remains active. Explicit article Scripture references are stripped
before clock checking as before, but an adjacent unlinked film clock is rejected.
No editorial content or presentation was changed.

### Independent experiments on the follow-up

New `tests/timecode-contract.test.ts` was discovered by the inventory-driven
runner without editing its list. It exercises current canonical baselines,
rendered HH:MM:SS, one-/three-digit hour fields, MM:SS, fractional clocks, the
Scripture exception and the existing decimal-seconds prohibition.

- Before the fix: **11 expected FAIL**, 179 PASS, 190 total. Raw negative evidence
  is preserved; no criteria were relaxed after seeing it.
- After: full `npm test` **143/143 JS + 190/190 domain**, typecheck PASS,
  lint 0 errors/warnings.
- Isolated #160 plus cumulative patches: **286/286 domain**, preview production
  build PASS. This is local compatibility evidence, not its full CI acceptance.
- Session tree: clean public production rebuild PASS; bounded Chromium
  390/1440 smoke repeated successfully (including semantic access gating, source
  targets, frame policy and indexing checks). Making-page axe still has
  `color-contrast` incomplete; no manual contrast or ART PASS is claimed.

Evidence: [wave2](61-AUDIT-EVIDENCE/independent-2026-12-06/wave2/).
The `source-sha256.json` there is the follow-up product/test manifest.
The `candidate-34daf42-cumulative.patch` there is a **cumulative replacement for,
not an addition to**, the first candidate patch. It includes both blocks against
original #160; dependency backports remain excluded. Pristine-file application
and equality with the tested candidate files were checked. The earlier patch and
logs remain historical evidence rather than being silently overwritten.

### Previous work and remaining boundaries

The continuation also inspected #160's `auditEvidenceBasis()` diagnostic auditor.
Previous agents already implemented several review-scope consistency diagnostics
there. That work is preserved. The first block's contribution is a publication
gate and stronger finite/integer/discrete-anchor checks, not authorship of all
ideas behind those existing diagnostics. The auditor is a diagnostic surface,
not a substitute for invoking the runtime/build validator.

The initial broad coverage limitations, SELF-VERIFIED status and release HOLD
still apply. In particular this continuation does not resolve raw WebKit/native
iOS failures, editorial/rights review, owner product acceptance, or deployment.


### Second publication receipt and subsequent reader regression

Second code commit: `6c75a0bfb808173f1f3d010bda1db066818b8feb`.
GitHub: https://github.com/FedorMilovanov/DeepMovieReview/commit/6c75a0bfb808173f1f3d010bda1db066818b8feb

Local HEAD, `git ls-remote` and GitHub ref API agreed after push. No associated PR
existed. The continuation then ran the candidate's **unchanged canonical-reader
audit** against its production-preview build with the cumulative patch, using
Chromium 158.0.8127.0 and no cold-anchor quarantine environment variable.

**91/91 journeys PASS, completed=true, errors=[], knownDefects=[]:**

- 7 hydrated-history journeys;
- 14 cold-anchor landings (300/700 ms font delays across seven viewport sizes);
- 35 no-JS journeys;
- 35 scripts-blocked journeys.

The audit itself states that it supplements rather than replaces reader-regression
and native AT gates. Its existing reader fixes belong to previous contributors;
this run independently confirms their compatibility with this patch. It does not
establish Firefox/WebKit/native AT acceptance, visual-art review, or all of #160's
required release gates. Screenshots were captured by the existing audit but not
visually reviewed or used as proof of appearance; they remain local, not in Git.

Report, bounded orchestration source, script/patch identities, server log and
exit-output are preserved in the
[canonical-reader evidence](61-AUDIT-EVIDENCE/independent-2026-12-06/wave2/canonical-reader/).
The orchestration had a six-minute deadline and process-group cleanup; the audit
finished in approximately 76 seconds. Browser and test server were stopped.
All retained text logs have only terminal line endings/trailing whitespace
normalized where necessary; failed assertions and substantive output are retained.

Current delivery remains local/self-verified code **published only to the assigned
personal branch**, not a merged or released product. No release HOLD was removed.

## Continuation: browser-normalized URL authority escape (wave 3)

**Independent new finding, reproduced then fixed.** The existing source and visual-asset guards checked a raw leading slash and rejected literal double slash/backslash, but accepted a slash, an ASCII tab/newline/carriage return, and another slash. WHATWG URL parsing removes those controls before resolving the authority. Consequently a supposedly app-root path could resolve to an external host. The existing production URL validator already rejected whitespace, but did not reject all raw ASCII controls. This is a publication-contract defect, not a claim that current film data exploited it or that CSP was bypassed. Existing restrictive CSP remains unchanged; external images can instead fail to load.

Implementation:

- `src/lib/url-policy.ts` is the single pure policy for literal app-root paths, absolute credential-free HTTP(S) source URLs and HTTPS-only production sources.
- Validate original input, not a trimmed/repaired copy: reject whitespace, backslashes and ASCII controls before parsing; also verify parsed app origin. Do not percent-decode path data or reject valid encoded/Unicode paths. This deliberately tightens previously tolerated raw whitespace in authored source links; encode spaces instead.
- Adopted by film-package, production-dossier and visual-asset gates, including variant, depth-map and mask paths. No rendering, data, CSP or acceptance weakening.
- Eight new contract tests include all ASCII controls, disguised external authorities, URL credentials, HTTPS-only production and supported encoded/Unicode paths.

Evidence in `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave3/`:

- Before fix: 195 tests, 193 PASS, **2 FAIL** (source guard and all three asset layers). `before-filtered.txt` keeps exact failing diagnostics and totals, omitting passing subtests.
- After fix: `npm test` with Node 24 and modern FFmpeg: **143/143 JS + 198/198 domain PASS**. Targeted suite 8/8, typecheck and lint PASS. Clean public production build and 390/1440 public runtime smoke PASS.
- Original candidate `34daf42a174e0e5bccaf9e90be41262a026207b6` plus wave2 cumulative patch and this incremental change: **294/294 domain tests PASS**, preview production build PASS. Candidate has an extra pre-existing presentation-label import; retained it rather than replacing its whole visual-asset module. First broad patch attempt correctly failed that context; the following historical 286-test run was baseline-only and is **not** counted as patched verification. Selective application then produced the actual 294-test receipt.
- Chromium **158.0.8127.0** DOM `anchor.href` independently confirmed all three authority escapes and two safe encoded-path controls. All routes aborted; zero external requests. This is a bounded URL-semantics witness, not a repeat of the 91-journey reader/AT matrix or a visual-art acceptance.
- `candidate-after-wave2.patch` is **incremental**: apply the previously delivered wave2 cumulative patch to original candidate first, then this patch. Pristine selective-file check, application and exact equality to tested candidate files PASS. Do not apply the first historical patch as well.
- `source-sha256.json` identifies the five tested personal source/test files; `verification.json` records commands/results/identity. Expanded full-test logs were kept transient; compact summaries and the full targeted TAP are preserved here.

Environment recovery before this block: Arena restored the published file payloads but local HEAD metadata was BASE. All 45 published paths were byte-compared against fetched personal HEAD `29f6057ff7e6ceda740b6ab03dd6558c4c762b30` (zero differences), backed up locally, explicitly staged and fast-forwarded to that exact owned commit. No reset, force-push or edits to another branch were used. Node dependencies and browser/media tools were reprovisioned in this sandbox. Recovery backups remain local-only, excluded from publication.

Identity remains **PROVENANCE**, personal branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`; a separate reliable Arena session ID is not exposed. **SELF-VERIFIED, FULL AUDIT incomplete, release HOLD.** Native WebKit/iOS/AT blockers are not cleared by this block. No main/#160 changes, PR creation, comments, merge or deployment.

## Continuation: canonical spoiler metadata and fail-closed ranks (wave 4)

**New independent finding.** `isSpoilerLevel()` accepted lowercase while narrowing to the uppercase `SpoilerLevel` union. `canRevealSpoiler()` subsequently indexed an uppercase-only rank table. The package gate did not reject malformed declared levels: lowercase/unknown module metadata could pass validation yet disappear even at FULL. Nested beat/source levels had the same authoring gap. Standalone article validation also lacked a canonical check for section levels; equal malformed values evade the adjacent-section ordering test. Separately, property-key coercion let a non-string object with `toString()` returning a level pass a rank comparison. This is a runtime-contract failure, not evidence of an externally reachable injection or an exploit in current committed film data. Unknown strings already generally failed closed at projection; the failure was silent acceptance and content loss.

Actual fixes:

- Canonical type guard now accepts exactly the five uppercase literals. Case-insensitive query normalization stays in `parseSpoilerLevel`; lowercase public links remain supported.
- `canRevealSpoiler` validates both arguments before rank lookup, preventing coercible objects from gaining a reveal decision.
- A shared declared-metadata validator walks nested records for the three schema fields `spoilerLevel`, `profileSpoilerLevel`, `interpretiveSpoilerLevel`; package validation uses it outside the article, and the standalone article validator owns its subtree. No duplicate article diagnostic pass. No silent normalization of authoring data.
- Optional absent/undefined levels preserve existing inheritance/FULL-only defaults. This check validates **declared values**, not the complete runtime schema or every absent required field. Missing-field/schema completeness remains a separate audit scope, not a claim of this fix.

Verification and preserved evidence: `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave4/`.

- Initial witness: **205 tests, 201 PASS / 4 FAIL**, including the coercible-object rank and package authoring failures. Filtered TAP preserves the actual diagnostics. Added three further boundary tests after implementing the fix.
- Final personal `npm test`: **143/143 JS + 208/208 domain PASS**. New targeted suite **10/10**: canonical/query separation, all 25 rank pairs, invalid/coercible runtime values, optional defaults, nested metadata, uniform malformed article sections, and projection refusal. Typecheck and lint PASS.
- Isolated candidate `34daf42a174e0e5bccaf9e90be41262a026207b6` + wave2 + wave3 + wave4: **304/304 domain PASS**, preview production build PASS. Preserved candidate-only spoiler labels and investigation validation. During setup the initial test filename collided with the candidate's six-test spoiler suite; the inventory dropped to 298 and was rejected as evidence. Own file renamed `spoiler-metadata-contract.test.ts`, original candidate suite restored byte-for-byte from its base, then final 304-test gate rerun. No predecessor tests removed or weakened. An earlier invocation from the personal working directory tested only personal files; not counted as candidate validation.
- Clean personal public production build PASS. Chromium **158.0.8127.0** public runtime smoke PASS, with 390/1440 px, JavaScript on/off, and six query states: default, lowercase/uppercase FULL, unknown, lowercase/uppercase MINOR. Actual article section IDs establish FULL parity across case, unknown→NONE fallback, and NONE as a strict prefix of FULL. Security/source/reflow checks also pass. No native AT, WebKit/iOS or visual-art acceptance claimed; axe contrast remains incomplete where recorded.
- `candidate-after-wave3.patch` is incremental after the wave2 cumulative patch **and then** wave3 incremental patch. Pristine selective-file check/application and exact equality to tested candidate files PASS. Personal and candidate SHA256 manifests are separate because the candidate retains valuable extra label/investigation code. Full targeted TAP and compact full-suite receipts are committed; expanded logs remain transient.

Identity **PROVENANCE**, branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`, starting published HEAD `0889ef2d0a8a614caf5b4d1df000b6f3b539b60b`. Separate Arena session ID unknown. **SELF-VERIFIED; FULL AUDIT incomplete; release HOLD.** No permission expansion, main/#160 writes, competing PR, comments, merge or deployment.

## Continuation: evidence material/status discriminator gaps (wave 5)

**Independent reproduction of a gap in my own first validator.** The initial review-basis gate checked outcome validity and compatibility for known materials, but omitted validation of the material discriminator itself. A copied registered record could use an unknown material, retain `outcome: "seen"` and put its anchor outside the recorded window: the visual-only window guard did not run, and no basis-specific error resulted. The UI would still label the outcome as seen while the unknown medium had no label. No claim that current committed film data used this bypass; it is an authoring/publication contract defect and a correction to my earlier coverage.

A related input gap existed in `reviewBasis()`: unknown ledger statuses were indexed into ordinary material/outcome mapping objects. Unknown strings yielded undefined metadata; inherited names such as `constructor` could yield inherited non-string properties. Empty observation lists returned before validating status, silently hiding invalid status input.

Actual changes, not proposals:

- `validateEvidenceReviewBasis()` now explicitly accepts only `frames`, `clip-frames`, `subtitle-track`. Unknown/missing/non-string material makes the existing package gate reject the basis, irrespective of which compatibility branch would otherwise run.
- `reviewBasis()` now requires a string status that is an **own** key of the supported status mapping, before deriving a result or returning for empty observations. It throws a specific diagnostic for unknown statuses. Truly absent entries and valid empty entries still mean no recorded basis; supported pending/refused/subtitle/seen outcomes stay distinct.
- Twenty new tests in `tests/evidence-discriminants.test.ts` cover unknown material/status families, inherited/coercible keys, the registered-package bypass, valid empty/absent entries, all four supported ledger outcomes, and supported clip-frame/subtitle bases. No observations, review authority, content truth or viewing coverage are invented.

Verification in `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave5/`:

- Before: **228 tests, 210 PASS / 18 FAIL**. Filtered TAP preserves failing diagnostics and suite totals; passing subtests omitted.
- After: personal full `npm test` **143/143 JS + 228/228 domain PASS**; targeted new suite **20/20 PASS**. Node 24.23.0, locked install using npm 12.2.3, modern FFmpeg reprovisioned in this sandbox. Typecheck/lint PASS, clean public production build PASS.
- Rebuilt original candidate `34daf42a174e0e5bccaf9e90be41262a026207b6` from archive and applied the existing wave2 → wave3 → wave4 chain, then this change: **324/324 domain PASS**, preview production build PASS. Candidate's additional `unsigned` review tally is preserved; the incremental patch does not replace the whole module. Its six pre-existing spoiler tests remain byte-identical to the original candidate.
- `candidate-after-wave4.patch` is **incremental**, after wave2 cumulative, wave3 incremental and wave4 incremental, in that order. Pristine selective-file patch-chain check/application and exact equality of **all cumulative touched files** to tested candidate PASS. Separate personal/candidate source digests preserve their legitimate differences. Compact suite receipts, full targeted TAP, build/typecheck/lint output and negative witness are committed. Expanded logs remain transient.
- Browser/native AT/visual matrix **not rerun for wave5**. This block changes pure validation/derivation, not valid-data rendering; production builds exercise the actual registries. Historical browser evidence is not relabelled as this HEAD's acceptance. FULL AUDIT/schema completeness/native release blockers remain open.

On resume the sandbox again had BASE HEAD metadata with all published payloads present. All **74** owned paths were byte-equal to fetched personal HEAD `e1ab43167735aa7418525720dc39440d41746509`; saved local backups, staged only that verified inventory, verified the staged tree, and fast-forwarded. No reset, force-push, deletion of unknown work or remote rewrite.

Identity **PROVENANCE**, personal branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`; separate Arena session ID not exposed. **SELF-VERIFIED; FULL AUDIT incomplete; release HOLD.** No main/#160 edits, competing PR, comments, merge or deployment.

## Continuation: HTML raw-text breakout in breadcrumb JSON-LD (wave 6)

**New independent security-boundary finding, browser reproduced.** The article used `dangerouslySetInnerHTML` with `JSON.stringify(breadcrumbSchema)`. JSON quoting does not protect the HTML script-element boundary: a film-title string containing an end-script tag can end the JSON-LD element even though its type is `application/ld+json`. A following inline script can execute. The existing comment that the object comes from a film package does not make the string safe in this HTML context. This is a conditional authored-data risk, **not** a discovered externally writable endpoint, attack against current film data, or production compromise. Current CSP permits inline scripts and is not a substitute for context-correct serialization.

Reproduction and actual fix:

- Before editing the sink, an isolated Chromium test asserted the source used raw `JSON.stringify(breadcrumbSchema)`, then embedded a controlled breadcrumb payload using exactly that strategy. Browser **158.0.8127.0** produced **3 script elements** and execution marker **1**, with **zero external requests**. It did not modify film data or run against a production site.
- Added pure `src/lib/structured-data.ts`: JSON serialization followed by JSON Unicode escaping for HTML delimiters and line/paragraph separators. It preserves JSON semantics and Unicode, does not use lossy HTML entities or strip title text, and fails on an unrepresentable top-level value. It is specifically for a script raw-text JSON body, not a generic JS/attribute sanitizer.
- Personal article route now calls this helper at the actual sink. Candidate #160 already moved the sink into [`film-article-reading.tsx` at candidate 34daf42](https://github.com/FedorMilovanov/DeepMovieReview/blob/34daf42a174e0e5bccaf9e90be41262a026207b6/src/components/film-article/film-article-reading.tsx); its legacy article route redirects. The integration patch changes that component's JSON-LD sink instead, retaining the redirect architecture and the separate existing outline handover script. First direct route patch failed context as expected and was not treated as a candidate fix.
- Eight regression tests cover mixed-case/newline end tags, HTML comment/script transitions, nested payloads, quotes/backslashes, Cyrillic/emoji/separators, JSON semantics, failure on unrepresentable inputs, and wiring to the actual rendering owner. An initial BigInt literal in the test failed the project's lower target during typecheck; changed to `BigInt(1)`, then typecheck and final suites reran PASS.

Evidence: `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave6/`.

- Final isolated browser witness **5/5 PASS**: exactly one script, no injected image/SVG elements, no execution marker and exact JSON roundtrip; zero external requests.
- Mutation negative control temporarily replaced only the compiled helper with raw `JSON.stringify`: **8 tests, 2 PASS / 6 FAIL**. Restored compiled helper, then **8/8 PASS** and browser rerun PASS. Tracked product code was never weakened for this control. This is a test-sensitivity receipt, distinct from the initial browser reproduction.
- Final personal full suite **143/143 JS + 236/236 domain PASS**. Typecheck/lint PASS; clean public production build PASS. Public Chromium runtime at 390/1440 PASS, including parsing exactly one real article breadcrumb JSON-LD element, existing source/security/reflow checks and spoiler query parity with JS on/off. Contrast remains incomplete where reported; no visual-art acceptance claimed.
- Isolated original candidate `34daf42a174e0e5bccaf9e90be41262a026207b6` + all delivered changes: **332/332 domain PASS**, preview production build PASS. This block does not repeat the full canonical reader/native/browser matrix.
- `candidate-after-wave5.patch` applies **after** wave2 cumulative, wave3, wave4 and wave5 incrementals, in order. Pristine selective-file application/check and equality of **all 20 cumulative touched files** to the tested candidate PASS. Candidate legacy redirect and original six spoiler tests remain byte-identical to its base. Personal/candidate source manifests, browser before/after scripts/results, full targeted/negative TAP, public smoke and compact suite/build receipts are preserved. JSON evidence containing real separator characters is explicitly parsed on preservation rather than normalized as arbitrary text.

Identity **PROVENANCE**, branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`, starting published HEAD `5a80ca5184f9672764e36b17d5c1f92a64620807`; separate Arena session ID unavailable. **SELF-VERIFIED; FULL AUDIT incomplete; release HOLD.** No main/#160 edits, competing PR, comments, merge or deployment.

## Continuation: editorial signature authority and date chronology (wave 7)

**New independently reproduced trust-contract defects.** Article and production validators required a `signatureBasis` property when a review date existed, but did not validate its value. Unknown strings, null, booleans and numbers could stand in for `HUMAN | DELEGATED`. Separately, article date validation trimmed whitespace while chronology compared the original strings: a padded draft date in December plus an unpadded January review date passed chronology. These are metadata-integrity defects, not proof of a forged current editorial signature or evidence that an actual review happened.

Actual fixes:

- `src/lib/editorial-review-integrity.ts` shares the review-metadata contract across article and production: exact canonical real YYYY-MM-DD dates, chronological order only for valid canonical dates, paired date/authority, and exact `HUMAN | DELEGATED` authority values. Validation reports errors without trimming, rewriting or granting a signature.
- Both validators use this common implementation rather than divergent duplicated byline logic. Article's published-review requirement remains intact. Unsigned drafts and valid HUMAN/DELEGATED metadata remain supported; this structural gate cannot authenticate the underlying human act or delegation.
- Seventeen tests cover supported and malformed authority values, the whitespace/chronology bypass, paired fields, unsigned draft versus published article, impossible/non-string dates, leap days, equal/later review dates, and non-mutation.

Evidence in `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave7/`:

- Initial run: **250 tests, 240 PASS / 10 FAIL**. Nine product witnesses plus **one pre-existing error in my wave6 report**: a candidate-only component path was written as a local concrete-file reference. Fixed the report to link that file at exact GitHub candidate SHA, without weakening the documentation gate. Preserved the initial failure and reran before product fixes: **250 tests, 241 PASS / 9 FAIL**.
- A separate production-only probe compiled an archive of personal starting HEAD `9335dd172983f24a5bddea9037784b14ed73b1e4`: **seven malformed authority values each accepted with zero errors**. This independently confirms production behavior rather than relying on grouped tests whose earlier article assertion stopped execution. Probe source and JSONL receipt are preserved.
- After fix: personal **143/143 JS + 253/253 domain PASS**, targeted **17/17 PASS**, typecheck/lint PASS, public production build PASS. Report changes are included in the final full-suite recheck rather than assuming pre-documentation results certify the final tree.
- Original candidate `34daf42a174e0e5bccaf9e90be41262a026207b6` plus cumulative delivered changes: **349/349 domain PASS**, preview production build PASS. Candidate-specific architecture and earlier work retained.
- `candidate-after-wave6.patch` is incremental after wave2 cumulative → wave3 → wave4 → wave5 → wave6. Pristine selective-file chain check/application and exact equality of **all 22 cumulative touched files** to tested candidate PASS. Personal/candidate source digests, compact full-suite receipts, full targeted TAP, negative witnesses and build/typecheck/lint output are committed.
- Browser/native/visual matrix **not rerun in wave7**; pure metadata validation changed. No browser or release acceptance is inferred from historical runs. Global FULL AUDIT, complete schema coverage and native release blockers remain open.

On resume, sandbox again restored BASE Git metadata with published file payloads. All **102** owned paths were byte-equal to fetched own `9335dd1`; preserved local backups, explicitly staged that inventory, checked staged-tree equality and fast-forwarded. No reset, force-push or remote rewrite.

Identity **PROVENANCE**, branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`; separate Arena session ID unavailable. **SELF-VERIFIED; FULL AUDIT incomplete; release HOLD.** No main/#160 writes, competing PR, comments, merge or deployment.

## Continuation: universal static hero versus tier/media restrictions (wave 8)

**New independent media-projection defect, reproduced on valid manifests.** `heroImageFromAsset()` chose the widest display variants without considering `minTier` or `media`. `ProductionDossierView` emits its output as unconditional picture/img URLs: it has no adaptive tier or media evaluator. A valid manifest could therefore supply a 2560px ULTRA-only variant that the static page loaded even for its universal/Lite view, or have a conditional image lose its media restriction. At the same time, choosing only the widest group made an AVIF become the fallback even when a smaller JPEG existed; an AVIF-only manifest also returned an allegedly universal hero.

Actual fix:

- Static hero candidates must be display variants available to **LITE**, with **no media condition**, using the existing `variantAllowedForTier()` policy rather than adding a second quality state machine.
- Choose the largest eligible JPEG/PNG fallback. Negotiate AVIF/WebP only among eligible variants at that same width. If no universal JPEG/PNG exists, return no optional hero rather than claim an AVIF-only universal fallback.
- This is a conservative static projection, not a new responsive-image builder; it does not erase conditional metadata or pretend to evaluate a browser media query on the server. General manifest validation is unchanged: other renderers may legitimately support AVIF-only or conditional assets.
- Current production cover output stays exactly the existing JPEG fallback + matching AVIF1280×720. No image files, styling, GPU logic or content changed.

Verification: `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave8/`.

- Before fix: **260 tests, 254 PASS / 6 FAIL**. Every synthetic manifest first passes the actual manifest validator, so these are supported-input witnesses, not malformed-data-only cases. Negative TAP preserved.
- Seven new tests cover tier/media restrictions on fallback and picture sources, smaller-JPEG/larger-AVIF, AVIF-only refusal, explicit LITE/PNG, non-mutation and current cover compatibility. Targeted **7/7 PASS**; full personal **143/143 JS + 260/260 domain PASS**, typecheck/lint PASS.
- Chromium **158.0.8127.0**, actual `ProductionDossierView` SSR: **8 before/after pairs PASS** (390/1440px × JS on/off × tier/media restriction). Old `currentSrc` loads the restricted asset, corrected output loads LITE. All image requests fulfilled locally with a 1px test image; this verifies resource selection, **not image fidelity or visual-art quality**. Old builder compiled from archive9335dd1; its source is byte-identical to starting HEAD9028010, with digest preserved.
- Clean public build PASS; public runtime smoke PASS at390/1440, including real current-cover JPEG fallback, decoded AVIF1280×720, source/security/reflow/JSON-LD and spoiler query checks. Contrast remains incomplete where reported. No native AT/WebKit/iOS or full reader-matrix rerun claimed.
- Original candidate34daf42 plus accumulated changes: **356/356 domain PASS**, preview production build PASS. Kept candidate-specific site identity imports; initial broad import-context patch correctly failed and was not counted as applied. Selective patch and final equality preserve that predecessor work.
- `candidate-after-wave7.patch` is incremental after wave2 cumulative, then wave3..wave7 incrementals in order. Pristine selective chain check/application and exact equality of **all 24 cumulative touched files** to tested candidate PASS. Separate source manifests, before/after browser harness/results, targeted/negative TAP, runtime evidence and compact build/suite receipts preserved. Full tests repeated after this report was added.

Identity **PROVENANCE**, branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`, starting published HEAD `902801089e70e3a03f4e4fcae9ef0cde37967f34`; separate Arena session ID unknown. **SELF-VERIFIED; FULL AUDIT incomplete; release HOLD.** No main/#160 writes, competing PR, comments, merge or deployment.

## Continuation: Scripture exemption cannot become an arbitrary clock allowlist (wave 9)

**New independent gate bypass.** `checkProse()` removed every declared `scriptureRefs` string with split/join before looking for clocks. The only check was substring presence. A declaration could therefore be the raw film clock, an entire paragraph, or a valid-looking prefix of a longer locator. For example, declaring `Ин. 12:34` inside `Ин. 12:34:56` left only the trailing colon/seconds, hiding the clock from the lexical detector. A second safe occurrence did not protect against masking a longer occurrence elsewhere. This is an authoring-contract defect, not a claim that the existing article used the bypass.

Actual fix:

- New pure `src/lib/scripture-reference.ts` recognizes an explicit set of Russian book names/abbreviations plus positive chapter/verse and nondecreasing same-chapter verse range syntax. It accepts only full declared locators, not arbitrary prose or raw clocks.
- Masking requires complete word/locator boundaries. A following colon, decimal fraction or numeric range continuation is not erased as though a shorter prefix were a complete reference. Invalid or non-standalone declarations produce an actionable diagnostic and leave the clock visible to the existing detector.
- Article integrity uses the helper. The schema comment now explains the narrow exception. All unrelated measured-value checks still inspect the original prose.
- This is intentionally **not** a full Bible parser, translation check, proof that a verse exists, or exegesis validation. Supported Russian aliases are explicit; new aliases/languages and multi-chapter locators require a reviewed grammar extension rather than an arbitrary exemption. No film text, Scripture text, source data or signatures changed.

Evidence: `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave9/`.

- Before fix: **271 tests, 263 PASS / 8 FAIL**. Negative witnesses cover raw/whole-paragraph exemptions, three-field/fraction/range-prefix masking and repeated mixed-safe/unsafe occurrences. Filtered TAP preserves failure diagnostics and suite totals.
- Added four further parser/masking/measurement boundary cases after the initial witness: targeted **15/15 PASS**. All **15 existing Scripture declarations in 13 article blocks** pass corpus validation without data changes; corpus IDs/references/errors preserved.
- Full personal suite **143/143 JS + 275/275 domain PASS**, typecheck/lint PASS, public production build PASS. Final full suite repeated after report addition so the documentation path gate also sees the final report.
- Isolated original candidate34daf42 with all cumulative changes: **371/371 domain PASS**, preview production build PASS. No predecessor tests or data were replaced.
- `candidate-after-wave8.patch` is incremental after wave2 cumulative and then wave3..wave8 in order. Pristine selective-file chain check/application and exact equality of **all 27 cumulative touched files** to tested candidate PASS. Source manifests, compact suite/build receipts, full targeted TAP, negative witness and corpus results are preserved; expanded logs remain transient.
- Browser/native/visual matrix **not rerun in wave9**. This block changes pure validation and contract comments; historical browser results are not relabelled as current-HEAD release acceptance. FULL audit/schema/native blockers remain open.

Resume recovery: all **131** owned published paths matched fetched personal HEAD `596f176258fdd00bbabf95e091348cb405c3c72b` byte-for-byte; preserved local backups, explicitly staged that inventory, checked staged-tree equality and fast-forwarded restored BASE metadata. No reset, force-push or remote rewrite.

Identity **PROVENANCE**, branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`; separate Arena session ID unavailable. **SELF-VERIFIED; FULL AUDIT incomplete; release HOLD.** No main/#160 writes, competing PR, comments, merge or deployment.

## Continuation: shared universal image projection for illustrations (wave 10)

**New independently reproduced coverage beyond wave8's hero fix.** Article and character illustrations used a separate `illustrationView()` builder which still emitted restricted `minTier`/`media` variants as unconditional img srcset and picture sources, and could promise an AVIF-only universal fallback. A second supported-input defect allowed duplicate width descriptors when JPEG and PNG (or repeated optimized encodes) shared a width. The browser receives unconditional URLs, not the manifest restrictions. This affects the reusable projection contract; no claim that the current illustration registry contains restricted malicious assets.

Actual changes:

- Added `src/lib/static-image.ts` with a shared universal-display eligibility rule using the existing LITE tier policy. Both static hero and illustration projections now use that rule; no new capability/adaptive-renderer state machine.
- Extracted the pure responsive illustration builder. Registry `illustrationView(id)` remains its lookup wrapper and the existing exported `IllustrationView` type is re-exported for compatibility. Article, character and homepage callers keep their existing API.
- Require an eligible JPEG/PNG fallback; do not erase media/tier restrictions. Emit each width once in a srcset; JPEG wins a JPEG/PNG tie, while stable declaration order resolves same-format encode ties. Existing sizes and AVIF-before-WebP source ordering stay intact. No transcoding, source-data edits or image files added.
- Tests exercise the **actual registry wrapper** with temporarily registered valid fixtures, restored in `finally`; pure-builder and hero parity/non-mutation are also checked. The shared eligibility rule prevents the two projection paths drifting again.

Evidence: `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/wave10/`.

- Before: **282 tests, 277 PASS / 5 FAIL**. Witness manifests first pass the existing manifest validator. Negative TAP retains actual failures and suite totals.
- After adding two shared-contract cases: targeted **9/9 PASS**, personal full **143/143 JS + 284/284 domain PASS**, typecheck/lint PASS. All **13 current illustration output objects exactly equal their pre-fix snapshots**; no current text/image output changed. Before/after corpus preserved.
- Public production build PASS. Chromium **158.0.8127.0** public smoke PASS at390/1440, JavaScript on/off: **all 13 rendered article illustrations** in each of four cases match the unchanged corpus in img srcset/sizes and picture sources, with unique width descriptors. Current-cover/source/security/reflow/JSON-LD/spoiler checks remain green. This is DOM/resource-contract evidence, not screenshot-based visual-art or native AT acceptance; contrast remains incomplete where recorded.
- Isolated original candidate34daf42 with all cumulative changes: **380/380 domain PASS**, preview production build PASS. Candidate identity/presentation/investigation additions retained; no predecessor tests replaced.
- `candidate-after-wave9.patch` is incremental after wave2 cumulative then wave3..wave9 in order. Pristine selective chain check/application and exact equality of **all 30 cumulative touched files** to tested candidate PASS. Separate personal/candidate source manifests, full targeted/negative TAP, corpus snapshots, runtime harness/results and compact suite/build receipts preserved. Final full suite repeated after this report addition.

Resume recovery: all **144** published owned paths byte-equal to fetched personal `55af2672a7f348792db418fb9dd0586d82304f20`; saved local backups, explicitly staged only that inventory, checked staged-tree equality and fast-forwarded restored BASE metadata. No reset/force/remote rewrite.

Identity **PROVENANCE**, branch `arena/19bc778b-deepmoviereview`, BASE `4fc661bfb564318bee37c0df771a5e32c9069dd6`; separate Arena session ID unavailable. **SELF-VERIFIED; FULL AUDIT incomplete; release HOLD.** No main/#160 writes, competing PR, comments, merge or deployment.
