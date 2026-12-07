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
