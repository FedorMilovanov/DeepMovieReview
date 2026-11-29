# Early SSR anchor repair candidate, not a font-policy/root-cause closure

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
