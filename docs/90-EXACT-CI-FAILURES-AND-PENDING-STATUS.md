# Exact b936801 failures and first product repair

## Review intake

Read MAX2 audit #5 (7252187190) and architect follow-up (7252224252), including the corrections: all 53 evidence records receive basis through canonical projection; stored confidence count is 40 HIGH /4 MEDIUM; the new reliability agent must revise unrecorded handling before data recalculation. No reliability merge/recalculation or competing change to that agent's files here.

Do not conflate the two failed jobs with failed hydration/build or assume every failure is identical across revisions. Earlier native reports differ; the results below are specifically run **46228126858 / b9368011f7b131e91413840dca6882a3a7329d6a**.

## app-shell job 141242904362: reader assertions, not a failed build

Hosted steps Typecheck, Domain regression tests, Lint, Build, Production route smoke test and Investigation/canonical-reader production evidence **passed**. `Browser visual and reader audit` failed. Public-surface build afterward was skipped, not passed.

Recovered job annotations through Checks API (blob logs remain inaccessible here). Retained diagnostic states: reader completed=true, **93 checks, 42 passed /51 failed**, Chromium. First concrete assertion at reader-regression.mjs:172:

- expected `.articleSpoilerBar` preceding `.articleStandfirst` inside `.articleHeader` on the legacy article URL;
- actual canonical reader has progressive chapter controls/reading note, no `.articleSpoilerBar`, so the ordering predicate is false.

Other reported failures include obsolete return-link/no-`:has` expectations and slow-navigation status. They require separate triage, not blanket infrastructure classification or bulk assertion removal. The gate remains red. Local full-reader run also reproduced the spoiler-bar and return-link failures; no claim that the full reader passed locally.

## Native iOS job 141242904064: screenshot transport and interrupted XCTest build

Recovered lossless original evidence via Checks bridge, exact revision and SHA-256 verified:

- Safari 141248227631 (multipart including 141248229732): `453a8bc2b2206379d1effc94e34b73e5a9bcffbc8abc3ed9e4f711b731bbcbf3`, 4,325,825 compressed bytes.
- Gesture 141248385545: `cac5cae15bc0a35e8bc7b33cd065b1c29c9def5bee3afff3273aa2efb6afebb1`, 3,258 compressed bytes.

First failure: `captureNativeSimulatorScreenshot`, ios-safari-audit.mjs:39/305, on `/films/the-truman-show/making`. Expected real PNG from `xcrun simctl io <udid> screenshot ...screen-05.png` within unchanged 45000 ms; actual `spawnSync xcrun ETIMEDOUT`, status=null, signal=SIGTERM, no output bytes. Earlier layout/menu hit-test records and screenshots succeeded for home, films index and FULL article at402 CSS px. Decoded and directly viewed original home PNG: rendered Observatory with Safari's first-launch coachmark over lower page. This proves those pages rendered on actual Simulator Safari, not that gestures/iOS acceptance passed.

Independent fresh-Simulator XCTest then failed `run.code === 0` at ios-xctest-gesture.mjs:297: actual code=null/signal=SIGTERM/timedOut=true after660000 ms. Captured xcodebuild tail ends **BUILD INTERRUPTED** while preparing/copying UI-test runner frameworks, not a passed test suite; no four-menu trace (menuNavigations=[]), one passive event only. Native interactions remain unverified.

These identify failing commands precisely. They do **not** prove a particular host-resource cause or exonerate all product code. Linux cannot run this same xcrun/XCTest step, so no fabricated local native green or environment-baseline proof is supplied. No timeout increase, retry, screenshot waiver, skip or native-job reclassification. Need a successful controlled hosted run or owner decision; PR not promoted.

## Product repair: pending feedback in the actual index

Inspected actual source: `FilmIndexFilter` switched to a plain Next `Link`, while the existing `NavigationStatus`/`useLinkStatus` lived only in unused `FilmTransitionLink`. Thus an actual slow index navigation had no visible status. This is a product omission, not a reason to weaken the slow-navigation gate.

Reproduce on prior production build: hold the film route's fetch response, activate the index card, expect `.filmLinkPending` text “Открываем разбор…” within5000ms — **failed**. Export the existing status component and render it inside the index Link's pending context. No animation restoration, new timeout, CSS, art/header/content change or test-file edit.

An initial attempt to extract the status into a new module tripped an existing source-location assertion. Rather than modifying that gate, retained the existing implementation/location and exported it for reuse. Final diff is only the export plus index import/render. The empty status has no SSR text and native links remain functional without JS.

## Executed repair validation

- Prior production held-response probe: red (missing status).
- New Node24 production build: held response → visible status → release → real article heading **PASS at7widths ×2motion modes =14journeys**. Requires an actual fetch response was held, not a prefetch-only or cached pseudo-test. Public published index build, not a claim of the hosted preview build's entire reader suite.
- Saved and directly inspected390px pending screenshots in ignored `browser-audit/pending-navigation/`; status appears on the card, not an invisible live region.
- New production canonical reader **84 PASS**, completed=true/errors=[].
- Node24 typecheck/lint, **150 infrastructure +180 domain tests PASS**, production buildPASS, diffcheck clean. Existing tests unchanged in this repair.

New exact-SHA hosted CI still required. Fixing pending feedback does not close the remaining reader failures, screenshot transport/XCTest build failure, independent gate review, source mapping or single SIRIUS door. Do not promote PR #153 on partial results.
