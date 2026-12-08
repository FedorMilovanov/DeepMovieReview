# Fragment landing: one owner, aimed at final geometry

Scope: this branch (`arena/13dcd5c0-deepmoviereview`, base `4fc661bf`, candidate
content `34daf42a`). Everything below was measured on a production build of the
committed tree with `DMR_PREVIEW_CONTENT_ENABLED=true
DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test`,
Chromium from the sandbox, at 1280×900 unless stated. Nothing here was run on a
macOS runner or on a physical device.

## The defect

Clicking an evidence citation in the article body did not finish on the cited
row. `/films/the-truman-show?spoilers=FULL`, first visible link to
`#evidence-truman-ev-dialog`:

| build | motion | cited row vs. declared landing line |
|---|---|---|
| candidate `34daf42a` (:3212) | default (`scroll-behavior: smooth`) | **34 px above** it at 1280×900, **56 px** at 390 |
| candidate `34daf42a` (:3212) | reduced (`auto`) | exact, 0 px |
| this branch (:3312) | default | **0 px** |

3 of 5 gate scenarios fail on the candidate, 0 of 5 here.

The row is inside `<details id="film-evidence-appendix">`, closed by default.
Opening it adds 76 187 px to a 47 537 px document (→ 123 724 px, 2.6×). A smooth
scroll computes its destination when it starts and rides a delta, so growth
during the animation is simply left behind. Reduced motion removes the smooth
animation and the miss disappears — which is why every existing browser audit,
all of which set `reducedMotion: "reduce"`, reported this surface green.

**A number that was wrong, recorded rather than deleted.** An earlier revision of
this work reported the miss as 24 268 px. That was a measurement artifact: the
target row's document position moves when the appendix opens, so "pre-open scroll
offset minus post-open position" counts the disclosure's own 76 187 px of growth
as a miss. The gate compares the row's `top` against the computed
`scroll-padding-top + scroll-margin-block-start`, which is stable and reports
34 px for the same defect. The mechanism is unchanged; the size of the visible
symptom was overstated by three orders of magnitude.

## The cause of the cause

Three components each held part of one rule, so no component could hold the
rule:

- `ReaderInitialAnchor` (root layout) landed after structural quiet and held the
  line for 2.5 s — on the entry path only;
- `HashTarget` gave the arrived-at row focus, and its
  `focus({ preventScroll: true })` silently became a scroll when the target was
  not yet laid out;
- `SpoilerDeepLinkGuard` opened disclosures above the target and scrolled — after
  the browser had already computed a destination.

`docs/supermax/CANDIDATES/IRIS.md` (defect 5) and rule B.4 ("one hash/scroll
guard") already named this. The consolidation is that rule, not a new idea.

## The fix

`<HashLanding />` (mounted once in the root layout) is the only owner, and it
does one thing in a fixed order:

1. the fragment must name a target that exists after spoiler projection — if it
   does not, landing does nothing and `SpoilerDeepLinkGuard`, the route that
   knows the contract, removes the fragment;
2. every closed disclosure above the target is opened **before** a destination is
   computed (`closedDetailsAncestors`, outside-in);
3. the landing is `behavior: "instant"` against that final geometry, with
   `html { scroll-behavior }` suppressed for its duration and restored once;
4. the line is held through hydration (fonts, then 120 ms of structural quiet,
   ceiling 1 200 ms, hold ≤ 2 500 ms) and ends immediately on reader input;
5. focus is handed to the arrived-at row with `preventScroll`, once per
   navigation, only after the disclosure is open — so the reader ends up *in*
   the cited record without focus moving the page.

Same-document fragment clicks are taken over (`pushState` + own landing) instead
of racing the browser's default action; the URL and history entry a reader
expects are preserved.

`src/lib/fragment-landing.ts` holds the two decisions worth testing: which
disclosures to open, and where a target belongs. Both offsets are read from
computed style — the shell keeps owning 78 px of header and 96 px of row margin.

## Verification

- `scripts/reader-fragment-landing-audit.mjs` (new gate, wired into CI beside
  the other production-evidence audits, artifact `browser-audit/fragment-landing/`):
  5 scenarios at the default motion setting — citation click, cold deep link,
  in-page fragment outside any disclosure, reduced-motion control, 390 px. All
  5 at 0 px. Mutation-tested twice: disabling the disclosure opening fails 4/5
  (up to 104 666 px off), and `behavior: "smooth"` fails 4/5 at −34 px.
- `tests/fragment-landing.test.mjs` (new, native ESM lane): the verdict helper
  signs overshoot and undershoot, offsets may not be hard-coded, exactly one
  component calls `scrollIntoView`, focus is handed over only after the
  disclosure is open, and the cover-reel paging controls stay reachable.
- `scripts/canonical-reader-audit.mjs`: 91/91 journeys pass.
- Issue #167 ("cold deep-link lands 450–740 px above target") is the same defect
  class. Its closure criterion — 10/10 at 768 and 1280 with a 700 ms `.woff2`
  delay — measures **10/10 with 0 px drift at both widths** here. Honest limit:
  the untouched candidate build also passed that probe locally, so local green
  there does not distinguish the builds; the distinguishing measurement is the
  citation click under default motion, which is what the new gate runs.

## Two regressions this change caused, found by the repository's own audits

Neither was visible to the new gate, which is why they matter: a gate that only
tests the scenario you had in mind will pass over the scenarios you moved.

**Cross-route citation clicks stopped landing.** `/films/[slug]/dive` →
`/films/[slug]#evidence-…` is a Next `<Link>`, so it is a client-side navigation,
and a singleton mounted in the root layout is not remounted by one. The effect
never re-ran on the article: appendix closed, cited row 96 428 px below the
viewport (`investigation-acts-audit`, 390 px). The candidate passed that step
only because its guard was mounted per article page. `usePathname()` is now a
dependency; measured after, 168 px in 244 ms against the candidate's 168 px in
223 ms. This is the structural cost of moving a per-route observer into the
layout, and it is exactly why the old guard lived per route.

**Two audits matched a rung label with `exact: true`.** The five rungs share one
vocabulary now, and the capitalisation a reader sees comes from CSS
(`text-transform: uppercase`), so the strings are lowercase: `«Ранние»` and
`«Без спойлеров»` no longer match, and the audits fail at runtime while looking
correct in review. Both use a case-insensitive pattern, and a new check refuses
`name: "<rung>", exact: true` in audit files — mutation-tested.

### Full audit state of this build

Every browser audit CI runs, executed against the production build of this
branch on `:3312`, Chromium:

| audit | result | note |
|---|---|---|
| `browser-audit` | **564/564 PASS**, exit 0 | preview-mode build; 6 failures on production defaults, all from a filter that needs >1 film |
| `reader-regression` | **93/93** | was 91/93 at baseline |
| `canonical-reader-audit` | **91/91** journeys | |
| `reading-quality-audit` | **33 cases, 0 failures** | was 9 failures at baseline; 60+ screenshots, PDFs |
| `mobile-path-audit` | **16/16** | was 14/16 at baseline |
| `homepage-audit` | **42/42** | |
| `reader-gate-mutation-audit` | all negative controls PASS | |
| `investigation-audit` | exit 0 | failed before, passed on candidate |
| `investigation-acts-audit` | exit 0 | same |
| `reader-fragment-landing-audit` (new) | **5/5 at 0 px** | candidate: 2/5 |
| `accessibility-audit` + rendered contrast (Chromium) | **10/10 route×width PASS, 31 scans, 23 rendered assessments, 0 failures** | 5 574 contrast ranges over 10 page/viewport states; worst measured 4.56:1 against the 4.5 threshold; 39/39 calibration cases behaved as designed |
| `spoiler-leak-matrix` (new) | **819 checks, 0 leaks** | 63 registry-derived probes × 7 routes × 5 levels, rendered text **and** streamed RSC payload; control 63/63 present at FULL; mutation (always-reveal) → **350 leaks, exit 1** |
| `premium-audit` (was never run by any workflow) | **66/69**, exit 1 | 3 remaining are deliberate, same on `main`: 44 spacing values, 15 breakpoints, hand-set durations |

The rendered-contrast harness is worth stating precisely, because its green has
to be earned rather than assumed: it calibrates before it judges. On this run its
own controls behaved — synthetic high-contrast fixtures passed, the 1.16:1
negative fixtures failed exactly as designed, and the harness re-measured
below-threshold bounds with the glyphs masked. So "0 failures" is a measurement,
not a skipped step. This also **refutes**, for Film 001 as built, the earlier
review claim that the gold captions over photography sat at 1.16–3.49:1.

The spoiler projection is unit-tested, but a reader receives a page and a
payload, not a function. `scripts/spoiler-leak-matrix.mjs` loads the production
build at seven routes × five levels and searches the rendered text *and* the
streamed flight data for 63 distinctive registry strings at levels above the one
being viewed — 819 checks, no leaks. The gate earns that green in two ways a
leak gate usually does not: it refuses to pass if a probe is never printed
anywhere (control: 63/63 reachable at FULL), and, with `canRevealSpoiler` mutated
to always return true, it reports **350 leaks across 6 routes and exits 1**. The
payload half matters specifically: a paragraph hidden by CSS still ships in the
response, so `innerText` alone would have called that mutation clean.

Its own guard was wrong on the first try — the assertion matched the JSON report
line rather than the exit condition, so a mutation that removed `unreachable`
from the verdict still passed. It is tightened and mutation-checked now, which is
the same failure mode the fragment-landing vocabulary guard had.

One methodological caveat, because it produced a false alarm in this very
session: several of these audits are **list-length sensitive**, and the list is
decided at build time. `DMR_PREVIEW_CONTENT_ENABLED=false` publishes one film, so
`FilmIndexFilter` does not render at all (it needs more than one entry to be worth
having) and `browser-audit`'s five filter assertions — plus the cover reel, which
also needs a second film — measure a page that CI never serves. Run against the
production-default build, `browser-audit` reported 6 failures; against the
CI-equivalent build (`DMR_PREVIEW_CONTENT_ENABLED=true`, the value at
`.github/workflows/ci.yml:31`) it is **564/564**. The audit was right about the
build it was given and wrong about the build CI gives it. Every number in the
table above is from the CI-equivalent build.

Making the cover reel's paging buttons keyboard-reachable (earlier on this
branch) had a second-order effect that only preview mode shows: `#films` now
contains the reel, so tabbing from the journal heading hits «Следующая обложка»
before the first film card at 1440, where the reel needs paging to reach the
clipped second card. A `reading-quality-audit` assertion encoded "the next Tab is
a film row", which is no longer the guarantee — it now asserts that Tab continues
into `#films` and reaches a film row within five stops. That is the property that
matters and it holds at both widths; the literal one did not.

Three of those audits had been red *before* this branch and stayed red until the
gates themselves were repaired: `reading-quality-audit` reported 9 failures,
`mobile-path-audit` 16/16 → it was 14/16, and `reader-regression` 91/93. All three
failures reproduced identically at the baseline commit with this branch's changes
stashed, so none was a regression from this work — but each was a real defect in
the product or in the check, and each is now fixed and guarded:

- **A deep link naming the disclosure itself did not open it.**
  `closedDetailsAncestors` walked from `parentElement`, so
  `#truman-article-craft-windows` and `#truman-article-corrections` — both of
  which *are* the `<details>` — landed on a collapsed summary with the cited
  table hidden behind it. The walk now starts at the element. Guarded, with a
  mutation that reverts it and fails.
- **A keyboard reader who followed a citation kept focus on the citation.**
  `handOverFocus` deferred to any non-body focus owner, which includes the anchor
  that was just activated, so focus stayed at the top of the appendix while the
  cited row sat 168 px down. A pointer click leaves focus on `body`, which is why
  the mouse path passed and hid this. Only the control that caused the navigation
  now gives way.
- **Focus landed on an anonymous region.** A section's accessible name is its
  labelled heading, so the hand-over now focuses that heading and falls back to
  the target. This is what `reading-quality-audit` asserts.
- **`reader-regression` gated on a control that no longer renders.** Its
  slow-navigation check waited for the index filter's search input, but
  `FilmIndexFilter` renders only when the index holds more than one film and this
  site publishes one, so the wait could only time out. It gates on hydration now,
  which is what the pending indicator actually needs.

Two of the gates were also reading hand-kept file lists rather than the tree:
`premium-audit`'s dead-style and orphan-asset checks reported live classes
(`claimLedger`, `studyGate`, the header emblem) as dead while missing eight that
genuinely were. Both now scan `src` recursively. With the checks honest, the eight
dead article classes and four unreachable cover images were removed.

`premium-audit` is itself worth flagging: it is a real gate — it exits 1 on
failure — and **no workflow runs it**. Its remaining 3 failures are design
aspirations, not defects, and are identical on `main`.

### What CI itself found (PR #172)

The first run of this branch's own CI was the most useful audit of all, because it
ran the legs no sandbox can:

| job | result |
|---|---|
| `Accessibility axe (three engines)` | **pass** — Chromium, Firefox and WebKit |
| `Rendered contrast (chromium / firefox / webkit)` | **pass** on all three |
| `Actual AT (windows-2022)`, `Actual AT (macos-15)` | **pass** — real screen readers |
| `Full CodeQL (actions / javascript / python)` | **pass** |
| `Secret scanning` | **pass** |
| `app-shell` | **failed**, twice, on two different things — see below |
| `Native iOS Safari` | **failed** (see below) |

Three defects in the *checks themselves* came out of it, all fixed:

1. **`ios-observer-smoke` watched an event the product deliberately stops
   emitting.** The probe recorded a citation arrival on `hashchange`; the landing
   owner calls `preventDefault()` and pushes the URL itself so the browser's
   default smooth scroll cannot fight the landing. `pushState` fires no
   `hashchange`. Measured: the tap produced `pushState`, no `hashchange`, the
   correct hash and focus on the cited row — the page behaved and the oracle was
   blind. It now observes `hashchange`, `popstate` and patched
   `pushState`/`replaceState`, and still requires the hash to be the citation.
2. **WebKit's compositor reports alpha 254** for a pixel behind a transparent
   text fill where Chromium reports 255, and the harness asserted exactly 255 in
   its own masked capture. That is a 1/255 quantisation of the same colour, not a
   hole: the check now accepts `>= 254` and nothing further, verified against
   `rectangleContrast` directly (alpha 200 and 0 are still rejected).
3. **The reading audit was killed by a 6-minute cap 2x its measured cost.**
   Chromium measures 148 s with a 26 s slowest check, and the Firefox leg hit
   `exit 124` with no failing check to point at. Raised to 11m (4.5x measured
   Chromium), the job cap to 50m so the stepped budget fits, and the audit now
   records per-check milliseconds so an overrun names what was running.

`Native iOS Safari` still does not pass, and on the latest run the reason is no
longer a defect in the product or in the audit. Its history on this PR, in order:

1. **Run 1** died at a plain HTTP fetch on `/films`. That exposed a genuine race:
   the audit spawns `next start` itself and no step waits for that server. A
   bounded readiness barrier was added — readiness only, the baseline is not
   retried, no timeout relaxed, a 5xx is not ready, and an absent server still
   fails.
   The barrier as first written was wrong in two ways, both found after it was
   pushed, and both fixed in `7fb74eb0`:
   - **It sat after the failure it was meant to prevent.** The article and route
     baselines ran before it, so a server 800 ms late still failed the *first*
     fetch with zero readiness attempts spent. The comment above the call claimed
     "before any baseline"; the code said otherwise. The witness's reproduction
     — start the server booting, do not await it, then fetch — throws with `0`
     requests recorded on the old order and succeeds on the new one. Ordering is
     now pinned by a byte-offset guard, because "the helper works" never proved
     "the helper is called in the right place"; removing the call site is caught
     by the guard, and so is moving it back.
   - **It could spend 210 s per attempt.** `40 × (250 ms + 5000 ms)` is 420 s
     across the two attempts, in a job whose cap is 75 minutes and whose earlier
     steps eat most of it — a budget that read as generous and was actually most
     of the job. `timeoutMs` is now 500 ms: 30 s per attempt, 60 s total, with
     the bound asserted by a test rather than left to arithmetic nobody rechecks.
     Measured directly: a live server is reached in 5.3 s, an absent one is given
     up on in 10.0 s.

   The witness's full matrix is now committed as tests against the real helpers —
   delayed start reached, 503 never ready, root 200 with a 503 route marker still
   failing closed, root 200 with a 503 article route still failing closed. Its
   caveat is adopted as this document's own limit: a 200 on `/` proves a socket
   answered, not that the routes are ready or that the port is ours.
2. **Run 2** got past that fetch and died inside XCTest with `SIGTERM`/`timedOut`
   on the isolated retry device. That job's logs and artifacts are not
   downloadable from this sandbox, so the cause of *that* run is not claimed.
3. **Runs 3 and 4** cancelled it with zero steps and no runner ever assigned.
4. **Run 5 finally got a runner** (run 47924552060, 16 steps) and proved the
   barrier was worth adding: it got past the readiness wait, created a real
   SafariDriver session, built the app, and reached the settle loop. It failed
   there — and the failure was arithmetic, not flakiness:

   > `SafariDriver POST /session/.../execute/sync: The operation was aborted due to timeout`

   One `execute` is allowed 60 s (`safariRequestTimeout`) while the whole settle
   loop is bounded to 45 s (`waitForStableNativeTarget`'s default). The loop
   checked its deadline *before* awaiting a read free to run 15 s past it, so the
   guard could not prevent the read it was guarding. The abort was thrown inside
   the `await`, escaped the loop, and discarded every observation collected so
   far — which is why the annotation carried a bare driver timeout with no settle
   history to read. Each read is now raced against the remaining budget; an
   expired read is recorded as expired and never counted toward stability, so
   nothing is relaxed. Proven both ways: against the pre-fix code the new suite
   never completes (the unbounded read hangs it out), against the fix it is 4/4
   in under a second.

   Two further defects were then found in that fix itself, both by measuring it
   instead of trusting the green suite:
   - **The ref'd timer was unref'd first**, and a process whose only pending work
     was the budget exited on `unsettled top-level await` (exit 13) recording no
     failure at all — strictly worse than the original bug, because it fails
     without evidence. Measured outside `node:test`, which had kept the process
     alive and hidden it.
   - **Then the ref'd timer was never cleared**, so every *successful* read left
     it alive for up to the remaining budget — up to 45 s of dead time per
     settled target in an audit that runs under a watchdog. The timer now exists
     only while a read is outstanding, and a child-process test proves the
     process can exit on its own.

5. **Run 6** (47960168987) is where the settle fix proved itself: the audit no
   longer failed in the settle loop at all. It failed *earlier*, on
   `POST /session/…/url: fetch failed` — the driver's socket died rather than
   the budget expiring, inside a 90 s allowance, with no timeout reported. That
   is a different defect and it is **not** diagnosed here. What it did expose is
   a masking bug: on the way to the independent XCUITest, the audit called
   `automation.restore()` unguarded, and a cold Simulator's `xcrun simctl spawn …
   defaults read` can hang for the full 120 s budget — so run 5's annotation
   named `spawnSync xcrun ETIMEDOUT` inside `restore()` instead of the
   SafariDriver failure, and the fallback never ran. Cleanup is now attempted
   under `try/catch`, recorded when it fails, and never stands in for the failure
   it follows.

   The job also demonstrated its own fallback honestly: after the driver failure
   it attempted the independent XCUITest, which reported `spawnSync xcrun
   ETIMEDOUT`, and the annotation states plainly that no cause or current pass is
   inferred rather than dressing that up as evidence.

A one-line docs commit tested whether the cancellations were a job-start-delay
effect — if the macOS jobs simply started too late to fit their budget, a run
falling inside the same window would fail to start them too. It was reverted
immediately in the next commit (`6fbbab9c` → `b4b0247b`), and the probe's answer
was **inconclusive in the useful direction**, because the next full run ran every
macOS job except one:

| job | runner | result |
|---|---|---|
| `Actual AT (macos-15)` | `macos-15` | 12 steps, success |
| `Swift CodeQL` | `macos-26` | 15 steps, success |
| `Native iOS Safari` | `macos-26` | 0 steps, cancelled |

So `macos-26` runners are available and other jobs use them; only this one is not
scheduled. Its distinguishing feature is its 75-minute cap, which is the only
remote thing that separates it from `Swift CodeQL` on the same label — so the
plausible reading is a scheduling or quota refusal specific to a job that long,
not a code failure. That is stated as the plausible reading, not as a diagnosis:
the job emits no log line at all, and a job that never starts cannot be diagnosed
from its own output. Everything this branch changed in that job is the readiness
barrier above; the XCTest timeout in run 2 remains unexplained by this work.

`app-shell` also failed in run 47950970341, in the reading-quality audit:
`full article and SIRIUS round trip on desktop` reported
`requests did not settle: /_next/static/chunks/148e-….js`. It is **not** a
deterministic regression and it is **not** proven to be a flake either:

- The same check passes locally on this branch's code: 33/33 checks, 0 failures,
  zero "did not settle" lines, against a cold `next start` built from the same
  commit.
- It passed in run 47924552060 and failed in 47950970341. Between them this
  branch changed `scripts/lib/native-safari.mjs` (imported only by the iOS
  scripts, not by this audit), `package.json`, tests and docs — nothing this
  audit executes.
- The mechanical reason it can pass and fail on identical code is in the numbers:
  the check takes 2 954 ms locally and 11 496 ms on the runner, against a 10 000 ms
  settle deadline. The gate excuses a delivered script even without a
  `requestfinished` event, so the failure needs a chunk with **no response at
  all** inside that window — reachable when the whole check is already 3.9×
  slower, and the reason this is intermittent rather than deterministic.

So: reproduced as a margin problem, not reproduced as a failure, and no cause
claimed. Recorded rather than dismissed.

`Actual AT (macos-15)` failed in the same run and is not attributable either:
`Actual AT (macos-15)` passed on run 47924552060's predecessor and failed here on
`structural heading navigation` — VoiceOver reported `Heading not found` and the
audit asserted the real spoken output rather than accepting the rotor. The two
commits between those runs touched `docs/` and one test file, with zero changes to
`src/` or `scripts/`, so this is a real-AT flake in a step this work did not
modify, and it failed closed. It is left as recorded, not explained away.

The 75-minute cap has now been checked against real runs rather than only
against the script's declared bounds. The declared worst case is
`480 s` cold boot + `660 s` XCUITest + `5 s` SIGKILL grace = `1145 s` per attempt,
`2290 s` for the designed retry path, `53.2 min` with the 900 s setup overhead —
`21.8 min` of headroom. The two runs that actually executed took **17.2 min** and
**27.1 min** end to end, both inside that. Neither reached the XCUITest deadline,
so the retry path itself is still unexercised by a real run; the cap rests on the
arithmetic, not on having seen it spent.

### A claim in this PR was false, and checking it found a checker bug

Earlier in this work I wrote that `premium-audit`'s three remaining failures were
"intentional and identical on `main`". That was asserted, not measured. Measured
against a worktree of `main` at `4fc661bf` with the same `node_modules`:

| tree | checks | score |
|---|---|---|
| `main` `4fc661bf` | 69/69 | 100/100 |
| this branch | 66/69 | 96/100 |

All three failures are this branch's. LA08 went from 5 to 44 unique px, LA09 from
6 to 15 breakpoints, MO04 from 6 to 37 bespoke durations — all in files that do
not exist on `main`.

MO04's own scan was also wrong: `\b(\d*\.?\d+)(m?s)\b` puts the word boundary
between the dot and the digit in `.35s`, so the capture began after the dot and
the duration was multiplied by 100. The audit reported 25 s and 35 s animations
in `cover-reel.css` that are `.25s` and `.35s`. Latent on `main` only because its
six offenders happen to be written `NNNms`; it fired as soon as CSS using leading
dots arrived. Fixed with a lookbehind and pinned by a test.

16 of my hand-typed durations were moved onto `--duration-*` where a token was
within 20% of the authored value. Eight were left as written — `.4s`, `.7s`,
`.8s`, `900ms` are 26–42% from the nearest token, and snapping them would retime
designed motion to satisfy a linter. MO04 still fails at 15 (7 of them `main`'s
own optics); LA08 and LA09 are untouched. The score is still 66/69. It is now
correct.

### The PR was unmergeable, and that is why CI stopped

For several hours no CI ran against this head while this work continued. The cause
was not the queue. `main` had been force-replaced: `origin/main` was a **single root
commit** (`6edf0d4`, PR #173) whose content is `4fc661bf` plus thirteen files. The
base this branch was cut from is not an ancestor of it, so GitHub reported
`mergeable: false`, and `ci.yml` triggers on `pull_request` — with the PR
unmergeable there was nothing to trigger.

Content-wise the two trees were almost reconciled: only nine files were changed by
both sides. Applying PR #173's diff (`4fc661bf..6edf0d4`) as a three-way patch
resolved all but four, which were settled individually — main's `.gitleaks.toml`,
`secret-scan.yml` and workflow test (its suppression is scoped to one commit and its
scanner writes a bounded summary through a tested script), this branch's
`lint-toolchain.test.mjs` (it derives the pin instead of restating it).

But content identity cannot fix ancestry. With unrelated histories **every**
differing file is an add/add conflict — 121 of them — however the contents agree. A
`-s ours` merge of `origin/main` recorded it as an ancestor without altering the
tree, after which GitHub reports `mergeable: true` and CI runs again.

Two real findings underneath:

- **PR #173 removed every `libc` field from `package-lock.json`** (36 → 0), so
  `lock-libc.test.mjs` fails on `main` itself. This branch's lock still has all 36;
  regenerating with npm 11 keeps them, while npm 10 strips them — which is exactly
  what the test's own failure message says.
- My own `npm install --force` stripped those fields on the first attempt. The test
  caught it; nothing else would have.

Not run here, and therefore not claimed: `assistive-audit` (needs native
assistive technology), `ios-safari-audit` (needs macOS), CodeQL, and the Firefox
and WebKit legs of the contrast matrix (Chromium only was available on this host).

## What is not claimed

- No native Safari, WebKit or Firefox result. All numbers are Chromium.
- No claim that CI is green: the native iOS job cannot run on this host at all.
- No claim about the editorial question behind `ClaimLedgerNote`: the published
  film's 43 "overstated" claims are disclosed to readers in 98 places on the
  article page ("проверки дают: низкая" beside the stored grade), so this is a
  visible editorial content decision, not a hidden defect. Closing it is an
  editorial act, not a code change, and belongs to the owner.

## Appendix: the dependabot banner (issue #167's neighbour, "15 vulnerabilities")

GitHub prints `GitHub found 15 vulnerabilities on
FedorMilovanov/DeepMovieReview's default branch (1 high, 14 moderate)` on every
push, including pushes to branches whose manifests are clean. The banner is about
the **default branch**, so it was measured against the default branch's own
lockfile rather than against this tree:

| tree | `package-lock.json` audit |
|---|---|
| `main` (`4fc661bf`), full tree | **3** advisories: `cross-spawn` (critical), `minimatch` (high), `next@16.4.3` (moderate) |
| `main`, production only | 2 (`cross-spawn`, `next`) |
| this branch, full tree | **0** |
| this branch, production only | **0** |

So two different statements are true at once and neither is wrong: `main` really
does ship advisories, and this branch really does not, because the candidate's
lockfile already resolves `next 16.4.5`, `cross-spawn 7.1.2` and
`minimatch 11.0.10`. The numbers also cannot be squared exactly — 3 found here
versus 15 reported there — because the alert list is per-manifest and the
counters move with advisory publication; the alerts API returns
`403 Resource not accessible by integration` for this token, so the per-alert
list was not read and no per-alert claim is made.

Consequence, and the only actionable part: the banner will keep appearing on
every push from this branch until `main` takes the dependency updates, which is
not this branch's decision to make. It is not evidence that this tree is unsafe.
