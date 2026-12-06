# iOS failure evidence and non-destructive CI sequencing

## Exact 581368f outcome observed

Run 46224812029: macOS AT and Native iOS Safari failed. Windows AT, actions/python/javascript/Swift CodeQL and Chromium/Firefox rendered contrast passed. App-shell subsequently failed in `Browser visual and accessibility audit`; WebKit contrast was still active at this observation. This is not overall green.

Actions log download still fails at the restricted blob host. Read app-shell annotations instead: observer calibration advanced to reader regression. Recorded reader failures include the legacy `/article` spoiler-control ordering, old homepage premise requirement, and an expectation for `Вацлав Гавел` in comparison text. These need source/browser triage against the canonical editorial contract, not blind deletion of assertions or a runtime rollback. Independent axe separation is necessary even when observer calibration itself passes: reader failure also previously suppressed axe.

## Verified iOS reports

Recovered through the Checks bridge, exact revision verified:

- Safari check 141230791571, SHA-256 `fafa2888538ac1012edcd649f0242467119af17c8a794add0c6e24841ae6289a`, 629 chunks, 1,886,389 compressed bytes.
- Gesture check 141230844290, SHA-256 `f3352b6e349712c572afd065c85dae029240c30f1d9e78fa5010ec95be5b006c`, one chunk, 688 compressed bytes.

On iPhone 17 Pro Simulator / iOS 26.5, SafariDriver failed homepage readiness after 47,384 ms / 16 samples. Recent samples show fonts loaded, element present, visible rect and hit-test containment all true; only `documentComplete` false. This does **not** establish an occluded product menu. No readiness assertion or timeout is relaxed.

Decoded and directly inspected the original Simulator screenshot from the verified report (ignored `.local/comment-review/ios-failure-0.png`). The Observatory is rendered, with actual bronze emblem, underwater background, journal CTA and menu. A native Safari first-launch “View Bookmarks, Share Menu, and Open Tabs” coachmark covers the lower page. This is an actual native capture review, not live device interaction or physical-iPhone acceptance. The screenshot alone does not establish why document completion remained false. XCTest already has a real native Close-tap path for that coachmark; no speculative duplicate dismissal is added.

After closing SafariDriver, the independent fresh-Simulator gesture attempt failed before native inputs with `TypeError: fetch failed`. Its FULL/NONE article baseline was recorded; route-marker baselines and gesture observations were not. The report lost failing URL and nested transport cause. No trusted tap or native menu success is claimed.

## Diagnostic repair

Centralize independent baseline HTML fetching with the same 30-second abort, exact HTTP 200 and HTML content-type checks, no retries/cache/synthetic fallback. Wrap failures with the exact URL and original Error cause; retain nested errors in bounded `inspect` output. Add explicit phases before article and menu route-marker baseline fetching.

Regression covers URL/cause identity, ECONNREFUSED retention, exact-once request, 404/non-HTML rejection and a valid HTML response. Red before helper implementation; green afterward. Node24 typecheck/lint, **147 infrastructure +180 domain tests passed**. Real local production `/films` and `/making` HTML requests also passed via the helper. These are diagnostic/local HTTP tests, not native closure.

## Submit new work without cancelling evidence

The earlier blanket `cancel-in-progress: true` cancelled valuable jobs whenever this integration branch was pushed. Scope cancellation off **only for this fixed integration branch**: a new candidate queues behind the current run rather than cancelling it. PR/main behavior and all semantic job failures remain unchanged. YAML parse and workflow-contract test verify the condition. This supersedes earlier docs' decision to hold pushes until all jobs finish: retaining the active run no longer requires holding reviewed fixes locally.

Push the accumulated independent axe job, VoiceOver query batching and iOS diagnostics on the current branch; require new exact-revision CI. Do not promote PR #153 or borrow 581368f partial results as validation of the new helper/workflow. Open product contracts (single SIRIUS door, genuine publisher/source mapping, first chapter, approved emblem master) are unchanged.
