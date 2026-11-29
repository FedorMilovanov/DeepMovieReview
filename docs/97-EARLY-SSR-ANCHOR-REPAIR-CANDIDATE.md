# Early SSR anchor repair candidate, not a font-policy/root-cause closure

> **Follow-up: not accepted.** Later interleaved review reproduced a positional failure even with this SSR candidate. Earlier zero-failure series below remain historical measurements, not a universal repair claim. See follow-up at end. Neither SSR nor the proposed optional-font policy closes all diagnostics.

## Review as work progressed

Read MAX2 request7257161344, then corrections7257290593 and7257307540 in full as they arrived. MAX2 withdrew his React/effect guard and earlier font-metrics/px recommendations. This candidate is **not that hydration-time guard**: it installs during initial SSR parsing, before load/font completion. Clarified distinction and remaining reds in7257324400. Also read GM02 accessibility update7257278909 and register round127257225004; neither surface integrated or edited.

Both our old and new diagnostic t0 are **after** fonts.ready+2rAF. No pre-font frame was quietly excluded to claim a pass. MAX2's wording that our earlier t0 preceded font-ready is not the method implemented in scripts/reader-anchor-comparison.mjs.

## Product candidate

FilmArticleReading prepends a small classic inline SSR script before ArticleView. Script source is a static constant; no query, hash, title or evidence data interpolated into executable text. Existing CSP already permits inline scripts; no CSP change, new package, remote resource, root-layout/header/style modification.

It captures initial fragment, registers load handler while parsing, then once fonts.ready resolves uses native scrollIntoView(blockstart,instant) for an existing article-section target. No guessed scrollY, timer loop, rAF retry, history replacement or focus change. Does not open a closed disclosure or invent a projected-out target. Empty/malformed fragments are ignored. Wheel/touch/pointer/key/hash/pagehide input cancels pending alignment and removes listeners; load listener and input observers are removed after completion. No-JS remains native behavior, **not claimed repaired by this script**. SPA outline/navigation behavior is unchanged; scope is the initial document.

Why this differs from discarded docs/96 experiment: React effect could install after initial font/anchor race. This script is actual served HTML, not merely Playwright addInitScript injected into a context. Unit tests evaluate that exact static source; production probes use its real SSR execution.

## Executed production evidence

Build with app-shell CI env, restart production3219. Baseline ad83c9e served3220, same env/dependencies.

-300ms/CPU1/768+1440/two rounds per tree: baseline **4/4geometryFAIL**, candidate **0/4geometryFAIL**; candidate all12positions within3px. browser-audit/anchor-early-300/report.json.
-700ms/CPU4/1440/three rounds: baseline **2/3geometryFAIL**, candidate **0/3geometryFAIL**, all9candidatepositions within3px. browser-audit/anchor-early-cpu4-repeat/report.json. Earlier one-round CPU probe had both trees within geometric tolerance; preserved separately, not treated as deterministic baseline failure.
-**Important:** the unchanged strict anchorSamplesWithinTolerance diagnostic still marks some candidate cases red because fonts.status becomes loading again after the explicit ready wait, despite correct positions. In three-round CPU probe strict failures were3/3 on both trees. We did NOT filter loading samples or relax its font-status predicate. These are geometry outcomes, **not all-sample/whole-diagnostic PASS**. New font requests triggered by scrolling can create another font-loading cycle; not declared the definitive cause without further isolation.
-Real browser input test holds fonts until DOM parsed, then dispatches trusted wheel or ArrowDown before release. Instrumented only scrollIntoView calls, not script behavior: no input →1targetcall; wheel/key →0targetcalls. Fragment and history length unchanged in all3cases. /tmp/eng-anchor-intent.log. Unit coverage additionally includes touch/pointer/hash/pagehide/missingtarget/closed-details/malformedhash/alreadycomplete document.

## Positive/negative response controls

Removed the actual SSR script from intercepted candidate HTML, with mutation count1 and6actual delayed font requests in every candidate case. All4candidatecases then had out-of-tolerance geometry. These included much larger offsets, **not the same natural+10px failure**, so this establishes guard sensitivity under interception, not exact root-cause equivalence. Report browser-audit/anchor-early-disabled-final/report.json.

Matched sham interception leaves HTML unchanged (mutation0) with script intact:2/2candidatecases within3px at all samples. browser-audit/anchor-early-sham/report.json. First negative attempt used route.continue for nonnavigation, masking the existing font route; delayedFonts=0 caused explicit rejection, and it was not counted. Changed temporary negative route to fallback, verified actual font interception before counting results. No product source mutation or injected replacement fix is committed.

## Canonical gate strengthened, not widened

Cold-anchor matrix now uses **300ms and700ms** on all7original viewports, same3px assertion at the same fonts.ready+2rAF checkpoint. Adds7cases:84→91. No test removed or made diagnostic-only, no tolerance/deadline increase. Runtime script does not know test delay or viewport.

First run passed all14cold-anchor cases, later failed at script-blocked journal admission count0 versus1. It had not explicitly waited for route commit before counting after card click. Added exact destination waitForURL plus articleShell wait, same preconditions already in shared journal audit; retained exact count1/no-spoiler query assertions. No hidden-content substitution or expected-count reduction. First report retained browser-audit/canonical-early-anchor/report.json.

Final complete canonical: **91PASS,completed=true,errors=[]**, browser-audit/canonical-early-anchor-final/report.json, /tmp/eng-canonical-early-final.log. This is Chromium only, not hosted three-engine/native acceptance and not proof every earlier-than-load frame is aligned.

## Gates and remaining work

Node24previewproductionbuild,typecheck,lint,156infrastructure+182domain testsPASS,diffcheckclean. No tracked captures/datasets/dependencies. Baseline and candidate servers retained for follow-up probes.

GM05 independent report7257314359 reproduces the unmodified4165452 geometric defect in another Chromium installation, but not in every width/CPU condition; other failures there are font-status-only. This supports keeping geometry and readiness results separate, not calling the race deterministic across machines. GM05 has not tested this new SSR candidate.

Independent MAX1/MAX2 review requested for static early script and canonical synchronization/additional300ms coverage. Candidate improves measured post-load geometry on our two red conditions; does not establish zero first-paint shift, universal font-policy correctness, no-JS anchor fix or strict font-readiness closure. Existing fullreader/nativeiOS/ownerhomepage-spoiler choices remain open. Do not promote PR153 from these partial results or borrow old green CI. Need exact new-SHA hosted run and independent review.

## Follow-up: independent optional-policy review and new SSR failure

Read MAX2 comments7257384526,7257388879,7257496043,7257502978 in full; read GM02 study measurements7257433565 and GM05 conflict/asset map7257548572 plus arithmetic correction7257551751. These do not authorize typography/branding policy or another branch merge. GM02 reports study CLS without navigation-target failure; do not turn that into an executed ENG study-anchor regression claim.

Fetched MAX2 patch5458101 without switching branch. Archived0c86b2b into isolated `/tmp/eng-optional-review`, hardlinked installed dependencies, applied the layout/C07 patches plus complete fonts.css and proposed test, built successfully in identical CI env. Served3221; verified compiled CSS has18 actual `font-display:optional` declarations. No product source in current branch changed for this experiment. Compare actual SSR+swap3219 (the comparison runner labels it baseline) versus SSR+optional3221 (candidate). Both contain the same SSR script; these results do NOT isolate optional without SSR.

Unmodified official comparison runner; all responses actually exercise delayed fonts; completed=true/errors=[]:

| Conditions | SSR+swap geometry failures | SSR+optional geometry failures | SSR+swap strict failures | SSR+optional strict failures |
| --- | --- | --- | --- | --- |
|300ms,CPU1,768+1440,two rounds|**1/4**|0/4|3/4|**2/4**|
|700ms,CPU4,1440,two rounds|0/2|0/2|2/2|**2/2**|

Reports: `browser-audit/optional-review-300/report.json`, `browser-audit/optional-review-cpu4/report.json`. Strict optional failures: t0 loading in both1440/300ms cases, third sample loading in both CPU4 cases. Therefore MAX2's universal claim that optional eliminates loading snapshots and closes both predicates was **not independently reproduced**. Optional controls font display, not a permanent loaded state for all FontFaceSet activity. No gate relaxation or typography-policy adoption follows from this.

**New SSR positional failure, not buried:** round1/1440/300ms, beforeFontWait top−534.78125, all three post-wait samples top−534.96875 versus expected194, final scrollY16763. This is a large miss, **not the original+10px signature**. Its cause is not established. This supersedes any inference that prior all-in-tolerance SSR series proved universal geometric closure. Candidate remains unaccepted; next root-cause work must retain this case, instrument native/hash/product scrolling timing without altering it, and compare the unmodified pre-SSR baseline. Posted exact mixed findings/request to correct closure claim in7257556530.

A separate read-only lifecycle trace on SSR+swap,CPU4/700ms/1440,three rounds establishes repeated readiness cycles: initial loadingdone≈2050/2076/2127ms includes Inter+JetBrains; later loading≈3822/3802/3666ms and loadingdone≈4707/4686/4514ms specifically includes Oswald Cyrillic+Latin. All12 measured positions in that trace stayed within3px; this is not the later failing300ms case. `browser-audit/font-lifecycle-0c86b2b/{report.json,probe.mjs.txt}`. Instrumentation observes events only, does not inject alignment/font loads. Why Oswald is first requested late is not isolated.

### Exact-SHA hosted checks, not acceptance

Run46273058027 at0c86b2b: app-shell fails **Browser visual and reader audit**, Chromium **47/93PASS,46FAIL**; first diagnostic requires spoiler controls before introduction, tail hidden spoilerOption and no-:has0vs6. Canonical/investigation step completed successfully. Axe three engines, Windows actual AT, Chromium/Firefox contrast and CodeQL completed successfully when inspected; native iOS and WebKit contrast still running. Success of an evidence-publication check is transport success, not an AT pass.

Actual macOS AT fails **eight-minute scenario deadline at mobile evidence outcome**. Official read-a11y-evidence verified check141382418598, revision0c86b2b0bf4de4ebe7b17b87d58a31346fab5c68,317374bytes,SHA25668585d961d29744d95ac003e94becbfec2444fdf01d382781581eb40ad217d2f. Do not misreport the prior SHA's Link-not-found as this run's exact failure.

Prior4165452 run46271314403 separately failed VoiceOver link navigation: actual spoken sequence scene row→collapsed summary→open summary→Link not found. Its diagnostic shows open=true and6nonempty links with clientRects, which establishes DOM presence only, not native AX usability. Verified check141374916240 transport/revision/hash,408506bytes,SHA256668174b84f9f38dffb68e9fb8248d42885089e1c38f7990e4b562c32dede9a86. Inspected the actual failure PNG: zoomed Safari scene row and VoiceOver Link not found overlay visible. Requested independent native-owner review7257368515; no concurrent assistive-audit/disclosure edits or timeout inflation. Azure log/artifact redirects unavailable here (EOF), so diagnostics recovered from Checks API instead.

## Diagnostic separation without changing strict acceptance

Request7258070320 scopes the change to diagnostic helper/runner/tests. `assessAnchorSamples` now reports `geometryPass` and `fontsLoaded` independently; `pass` remains their conjunction. The existing `anchorSamplesWithinTolerance` delegates to that same strict result. Nonempty series, finite geometry/tolerance, nonnegative tolerance, every sample within tolerance and every font status loaded remain required. No sample time, cold-delay matrix, canonical gate, browser setup, deadline or product source changed.

Tests cover all four geometry/readiness combinations plus an explicit matrix compared against the **previous predicate written independently** (invalid/missing/empty/non-finite data, missing/loading status, exact3px and over3px, invalid tolerances). Negative in-memory module mutations dropping either conjunct are both rejected. Live CPU4/700ms/1440 comparison, one round per tree: baseline geometry=false/fonts=false/pass=false; SSR candidate geometry=true/fonts=false/pass=false. Report `browser-audit/anchor-split-diagnostic/report.json`, **real strict exit1**, not a pass. The new fields diagnose the two different failures without hiding either.

Validation: Node24 full `npm test` **157 infrastructure +182 domain PASS**, targeted ESLint/oxlint PASS, diff check PASS. First full run failed lint-engine scope parity because our ignored diagnostic folders retained executable scratch `probe.mjs` files; oxlint's inventory included them while ESLint excluded them. Preserved those three scratch sources as `probe.mjs.txt` (font-lifecycle,scroll-order,scroll-order-outline), without changing lint rules/ignores or tracked source. Corrected full rerun passed. No need to build unchanged product for this helper-only patch; hosted checks still required for acceptance.

Further root-cause observations posted7257971218: uninstrumented300ms/1440 four-round comparison baselinead83 geometry2/4FAIL,SSR0/4FAIL but strict3/4FAIL. This does not erase the earlier large counterexample. Separate eight instrumented opens saw exactly one SSR scrollIntoView call and all geometry within tolerance; observation wrappers can affect timing, so no negative proof of a race. Four additional traces measured the no-JS outline at787.1875px before hydration, then absent after ReadingOutline portals to the header: docH45796→45009 and scrollY16821→16034, before the next Oswald loading cycle. This identifies a concrete **non-font** layout transition, not proof that it causes the rare large miss. Sources/reports retained in `browser-audit/scroll-order{,-outline}/` (`probe.mjs.txt`). No reading-outline layout patch shipped without coordinating this shared interaction surface.
