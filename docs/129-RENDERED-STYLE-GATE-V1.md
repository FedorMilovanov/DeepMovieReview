# A gate that can see CSS, and the 135 links it found

Status: `audit:style-render` added; one real defect found and left for review.

## Why this exists

The previous delivery broke the stylesheets and shipped. The mechanism is
worth restating because it is the argument for everything below: a regex over
selector lists turned `.articleSupport a, .articleSupportSingle a, …` into
`.articleSupport a a`, dropped the head of a print selector list, and deleted a
print rule whole. After that commit:

- `npm run typecheck` — clean
- `npm run lint` — clean, 0/0 across 269 files
- `npm run audit:styles` — "Style contract passed: 74 CSS files"
- `npm test` — 175 + 268, all passing
- `npm run audit:film001` — 73/73

Every gate this repository has was green while the stylesheets were damaged,
and they were green because none of them render anything. A selector that
parses but matches nothing is not a syntax error, not a lint finding, and not a
contract violation. You cannot read it off the file. You have to put it in a
browser and measure.

So the deliverable here is not another linter. It is a rendered-style snapshot:
`scripts/style-regression-snapshot.mjs`, wired up as `npm run audit:style-render`.

## What it does

For each route and viewport width it loads the page, walks every element that
has a non-zero box, and records 20 computed properties plus the rounded box
geometry, keyed by a DOM path. Two runs produce byte-identical JSON when
nothing visible changed. `--compare BEFORE.json` diffs the two and exits
non-zero with a list of the elements that moved.

Three details matter, and I got all three wrong on the first attempt:

1. **Collapsed content has to be opened.** The first version skipped
   zero-size elements, which is reasonable until you remember that `<details>`
   ships closed. The entire `.articleSupport` apparatus is inside closed
   `<details>`, so the first version could not see any of it. It now snapshots
   twice per route: as shipped, and with every `<details>` opened. That
   doubles the node count and is the only reason the rules for collapsed
   content are covered at all.

2. **Print has to be emulated.** Print rules are inert on screen. The damage
   the regex did to `reading.css` was almost entirely inside `@media print`,
   which a screen-only probe cannot observe in principle. `--media print`
   emulates the media type.

3. **A difference must be attributable.** When the gate reported 16 diffs on a
   deliberately deleted print rule, thirteen of them were ancestor heights
   propagating a single child change. That is correct but noisy; the shallowest
   diff names the real cause.

## Proof that it works, both directions

A gate that never fails is indistinguishable from a gate that does not run, and
this repository has already shipped one guard that "survived mutation testing"
by never branching on real data. So the gate was tested against a known break:

- Clean build, compared against its own baseline: **0 differences.**
- One print rule deleted (`.articleShell .articleVerdictGrid { display: block;
  margin: 3mm 0 }` — one of the three rules the regex actually destroyed):
  **16 differences**, document height 83787px → 83770px.
- Rule restored, rebuilt: **0 differences.**

Two failures first, both instructive and both recorded here rather than papered
over:

**Attempt 1** changed `.articleSupport a,.articleSupportSingle a,… { color:
var(--instrument-ice) }` and the gate saw nothing. That is not a gate failure.
`--instrument-ice` is defined as `var(--ink-2)`, and `.articleSupport a` already
sets `color: var(--ink-2)`. The edit was a genuine no-op: a duplicate of the
value already in effect. The brace-balanced matcher had destroyed the *shape* of
that selector list, and the shape had no visual consequence, so nothing
rendered differently. This is why an assertion like "the CSS text contains no
`a a`" is worth more than a pixel diff for this particular damage, and why both
checks are worth having.

**Attempt 2** removed the `body:has(.articleShell) :is(.skipLink, .siteHeader,
…)` head from the print rule and the gate saw nothing either. Also not a gate
failure: `CSS.supports("selector(:has(*))")` is `false` on Chrome 92, the only
browser available here, so that half of the selector never applied. The header
and footer were still hidden in print by the *second* selector in the same list,
which does work. The corruption is real on a modern engine and unobservable on
this one. The gate reports honestly what this engine renders; for damage that
only a newer engine can see, this sandbox cannot be the proof, and saying so is
better than a green check that means less than it appears to.

## The defect it found

While calibrating, a probe measured every link inside `.articleSupport` on the
FULL reader:

- 152 such links at 390px.
- **135 of them measure 14–16px tall.**
- 17 measure 35px or more.

`.articleSupport` is the "Сцена и источники" disclosure that appears under
citing paragraphs; its links jump to the evidence record for that paragraph.
They are the primary navigation from a claim to its support. At 14px they are
plain text with an underline, and on touch they are well under any reasonable
target size. The stylesheet already contains the intended fix:

```css
.articleSupportSingle a { min-height:44px; display:inline-flex; align-items:center; }
```

It does not apply, because **`.articleSupportSingle` does not exist in the
markup** — zero elements. The class was dropped from `article-view.tsx` in
`bd44d7e1` on `arena/13dcd5c0`, a branch that is not part of this candidate, and
the rule stayed behind as a selector for something that no longer exists. So the
44px intent has been dead in production, and nothing noticed, because a rule
that matches nothing is exactly what all the existing gates are blind to.

This is the same class of finding as the dead-class cleanup, but the consequence
is the opposite: the dead selector here is not clutter, it is a lost fix. Which
is the general argument against deleting dead CSS wholesale — some of it is
dead because the markup drifted away from it, and the drift is the bug.

## Correction: "touch-target failure" was the wrong claim

The first version of this document called the 135 short links a touch-target
failure. Measuring against the actual standard rather than against a 44px
instinct says otherwise.

WCAG 2.5.8 (Target Size, AA) asks for 24×24 CSS px **or** sufficient spacing:
the 24px target circle must not intersect another target's circle. Measured
against all 815 interactive targets on the rendered page, the 135 links produce
**zero spacing violations**; the nearest neighbouring target to a support link
is 811px away. So they passed AA. The 83 undersized targets outside
`.articleSupport` split into 58 inline prose links (exempt as inline), 16
`.articleTimelineBasisLabel` links and 10 radio inputs — and the radios turned
out to be 13×13 with visible `<label>` boxes of 157×62 and 301×86, which is a
correct pattern, not a defect. None of it was a violation.

What the links actually were: **inconsistent with the project's own 44px
standard**, which `min-height:44px` applies to interactive elements in 18 other
places. That is a weaker claim than an accessibility failure and it is the true
one. Writing the stronger claim first was the same mistake as the dead-class
regex — acting on a shape that looked right instead of measuring.

## The 44px intent, restored (what changed and what it cost)

`.articleSupportSingle` rendered an inline "Опора · 12:34 · …" paragraph for the
one-support case until `bd44d7e1` folded that case into the list. The rule
stayed; the class did not. So the fix is not to resurrect the class but to apply
the intent to the links that inherited the job:

```css
.articleSupportSingle a,
.articleSupport li a { min-height:44px; display:inline-block; padding-block:.6rem; }
```

Three attempts, and the first two were wrong in ways only measurement caught:

- **`display:inline-flex`** (the original rule's value) shrink-wraps and
  disables wrapping. The label "Прожектор «Сириус»" broke onto three lines at
  144px wide instead of one. Visible improvement, checkable in one probe, and I
  nearly shipped it. `inline-block` keeps the flow and the wrap.
- **`padding-block:.35rem`** produced 55px rows: 44px of content plus padding,
  because `min-height` is a content-box minimum when the global reset is not in
  effect.
- That reset *is* `box-sizing: border-box`, and it lives inside `@layer base`.
  Chrome 92, the only engine here, has no `@layer`, so the whole layer is
  dropped and **every box on the page is content-box**. The 63px I measured was
  the engine's model, not the stylesheet's. Emulating the modern reset before
  measuring gives 44–57px, which is the intended result. This is the third time
  in this session that a measurement on this engine needed a stated caveat
  before it meant anything.

Result, verified at 320/390/768/1280: 124 links, every one ≥44px, zero
horizontal overflow, no row taller than one wrapped line. The evidence-link
journey still works end to end — 257×63 box, `:focus-visible` outline 2px,
click lands on the record with height 400.

## Also repaired here

The `git checkout HEAD~1 -- src/styles/` that withdrew the bad sweep was too
broad: it also reverted the one good stylesheet change in that commit, CR07's
`#f2eee6` → `var(--ink-1)` in `cover-reel.css`. Restored, same value, and
`premium` went 93 → 94. The lesson is narrow and worth keeping: a directory-wide
revert takes the good with the bad, and the audit that was passing will not tell
you — it only tells you what is still wrong.

## Still not fixed

The eight dead classes remain, now measured rather than guessed: **112 class
selectors** in `src/styles` match no element. `articleSupportSingle` was one of
them and it carried a real fix; the rest may too. That is the argument for
reading each against its history instead of deleting a list. `audit:premium`
reports the eight it knows about and scores 94/100.

## Using it here is not using it in production

On this engine the snapshot is trustworthy for *comparisons* — same engine on
both sides cancels the engine's quirks — but its absolute numbers are not the
production ones. `@layer` is the concrete case: the global `border-box` reset
lives in one, Chrome 92 drops the layer, and every measured box is therefore
padded outside its own height. The snapshot did not need to care while it was
only diffing two runs, and it must care the moment someone reads a number off it
and calls that number a defect. Emulate the modern reset before believing any
absolute measurement, and say which model you measured in.

## How to use it

```sh
npm run audit:style-render -- --base http://127.0.0.1:3100 --out before.json
# … change CSS, rebuild, restart the server …
npm run audit:style-render -- --base http://127.0.0.1:3100 --compare before.json
```

`--media print` for the print sheet, `--widths 320,390,768,1280` for more
viewports, `--routes` to narrow. It needs a running server and Chrome; it is a
release check, not a pre-commit hook.

## What no gate here can do

The WebKit `254 !== 255` contrast failure on PR #160 is the same shape of
problem from the other side: a real finding this sandbox cannot reproduce,
because it has one browser and that browser is four years old. Between a gate
that cannot see the damage and a gate whose damage cannot be seen on the
available engine, the honest position is to name the gap rather than to claim
coverage. Both are written down here for that reason.

## Outcome: 1009 lines of dead CSS removed, and the rule for the next one

`scripts/prune-dead-classes.mjs` prunes with postcss rather than a regex: it
splits selector lists on top-level commas (respecting parentheses, brackets and
strings), drops only compounds that are *nothing but* dead class names, and
keeps living siblings. The construct that the July regex destroyed —
`body:has(.articleShell) :is(.skipLink, .siteHeader)` — survives because it is
not only dead classes. 169 rules, 29 partial list edits, 19 files, and 1009
lines gone.

The snapshot proved it: byte-identical across 17,571 nodes at 1280 and again in
print. Getting that baseline right took three attempts — the first two measured
a build whose `.next` was stale after `git stash`, which reported 134,680
differences and read like a catastrophe. A style diff is only as good as the
build on both sides of it.

**The rule this established, and where it stops.** "Nothing renders differently"
is necessary but not sufficient. `.articleTimelineBasis` has no element, so the
parser pruned it, and a regression test failed: the rule pins the basis to the
evidence column and its `45em` override unpins it on phones, and the bug it
documents — an implicit grid track squeezing the timecode to five lines at
390px — is one this repository shipped once. Deleting it would have deleted the
only written record of why the layout must not regrow that track. Restored.

So a class can be dead and still guard a live one. `.articleTimeline` had no
such claim — 0 elements on all 16 routes, no test, no descendant that mattered —
and is gone. Where it was ambiguous, it stayed.

## What the remaining premium failures are actually made of

`premium` reports three of them and I checked each instead of moving the number.
All three are true statements about the stylesheet and none is a defect.

**LA08, "too many literal px": 44 values, but 6 of them are not sizes.** A
quarter of the count is breakpoint widths (360, 400, 480, 560, 720, 760, 960,
1020, 1280) sitting in `@media` conditions, which the audit's `:\s*\d+px`
pattern cannot tell from a `padding` or a `width`. Of the 33 that really are
declarations, two files hold 36 of them: `dive-atlas.css` (19) and `dive.css`
(17). Three aggregated files have none at all. So this is not "the styles are
full of magic numbers" — it is two older files from the dive experience that
were never tokenised, and the rest of the reader is already on tokens.

**LA09, "more than six breakpoints": 14, down from 15** because this branch
deleted a dead `@media` block. They are spread across 11 stylesheets
(360/380/400/420/480/560/640/720/760/900/960/1000/1020/1100) and every one of
those widths renders without horizontal overflow, checked individually. Getting
to six means rewriting the layout at eight widths in eleven files — a visual
refactor, not a cleanup, and not something to do while #160 is on HOLD.

**MO04, 36 literal durations.** Same shape: animation timing in 17 files,
mostly decorative loops.

None of the three is fixed here. What changed is that the number now has an
explanation attached, so whoever picks it up knows it is two files for LA08
rather than a rewrite of the reader.

## P0 in this tool, confirmed and fixed

SUPER MAX reported it from an independent read of the source, and it was real:
`--out` was written **before** `--compare` was read. Pointing both at one path
therefore overwrote the baseline with the current snapshot and compared it
against itself — "style regression: none" every time, for any change. I
reproduced exactly that: a mutated stylesheet, same path on both flags, clean
exit.

The fix, matching what the oversight asked for:

- **Reject simultaneous modes before anything happens.** The snapshot function
  is now the only caller of `chromium.launch()`, so every usage error exits 2
  without starting a browser or touching the filesystem.
- **Read the baseline before rendering.** If it is missing or malformed the run
  exits 2 and no output file is written; the recorded bytes are never at risk
  from a run that fails.
- **Compare paths by identity, not by string.** `resolve` + `realpath` on the
  deepest existing ancestor, so `base.json` vs `./base.json` vs a symlinked
  alias all collapse to one file.
- **Reject duplicate, unknown, valueless and positional arguments**, plus an
  invocation that neither records nor compares — previously `--out` alone with a
  typo in the flag silently recorded nothing and reported success.

Tests, in `tests/style-render-cli.test.mjs`, registered in `npm test` (175 → 185
assertions): same-file, different-spelling, symlink alias, missing baseline
(with a check that no output is written), invalid baseline, duplicate/unknown/
valueless/positional args, nothing-to-do, non-positive widths, and two positive
controls — a matching baseline exits 0 and reports none, and `--out` records a
readable baseline. All ten run against a stub browser, so they need no Chromium
and no server.

**The mutation control, finally run properly.** Two attempts failed for reasons
that had nothing to do with the tool, and both are worth recording because they
are the same trap twice:

1. The mutation never reached the served CSS — Turbopack served a cached
   transform even after a rebuild. Verification before measurement is not
   optional.
2. Once it *did* reach the CSS, `padding-top: 61px` on `.articleDuelSide`
   computed to `8px`: the element renders closed, and
   `.articleDuelSide:not([open]) { padding-block: .5rem }` overrides
   `padding-top` on a closed `<details>`. The mutation was a no-op by cascade,
   not a gap in the gate. A mutation that cannot take effect proves nothing
   about coverage either way.

The third attempt mutated `height: 120px` in the rule that actually wins, after
confirming the value is present in the served stylesheet and after a clean
`rm -rf .next` build. The gate reported **85 differences**. So the property list
does detect a real layout regression, and the earlier green results were
mutation artefacts rather than blindness — which is the outcome I wanted to be
able to state, and could not until it was actually measured.

## The pointer-hit-test question, and a fourth engine artefact

ASTRO's finding on the existing browser audit is correct and worth acting on:
`browser-audit.mjs` opens the mobile menu with `evaluate("document.querySelector('.menuButton')?.click()")`,
which dispatches the event regardless of what is on top of the button. A button
covered by an overlay passes. It is a hypothesis about coverage, not a proven
gap, and the oversight asked for a pointer-based check before anything is
certified.

Following that pointer led somewhere: `.menuButton` **does not exist in the
server HTML at all** — it renders only when `hydrated` is true, with a
`<details class="siteMenuFallback">` as the no-JS path. So on any engine without
hydration, the audit's selector is null, the optional chaining swallows it, and
the check reports against a button that was never there. That is a second reason
the programmatic click cannot be trusted as evidence.

Testing the path a reader actually has instead: at 390px the fallback summary is
87×68 and `elementFromPoint` at its centre returns the `SUMMARY` itself — a real
pointer reaches it, and clicking through opens the disclosure and navigates to
`/#films`.

Then the numbers looked wrong. The fallback's link measured **413px wide in a
390px viewport**, 31px off-screen, at every width from 320 to 414. That is not
the product: `.siteHeader` carries `width: 100%` plus `padding-inline`, and
`box-sizing: border-box` lives in `@layer base`, which Chrome 92 does not
support. With the modern reset emulated the header is 374px in a 390px viewport
and the menu is 374 — no overflow, at both widths tested. **Fourth time this
engine manufactured a defect that does not exist**, and the first time it
presented as a plausible accessibility failure rather than a layout oddity.

The conclusion is not "the audit was right" or "the audit was wrong". It is that
a programmatic click is not evidence about reachability, that the object it
clicks may not exist, and that on this machine any geometry claim needs the
border-box caveat stated before it means anything.

## Both defects AXIOM found in the hit-path, confirmed and fixed

AXIOM ran the exact collector against real Chromium 144 with two sibling
buttons at one 120×48 rect and a z-index swap, and found two things. I checked
both in the source rather than taking them on report, and both were real.

**The hit identity was not an identity.** It stored ancestor tag names, so two
stacked siblings both recorded `button`. A z-index change that moves which one a
pointer reaches produced an identical snapshot — the mechanism answered "same"
where behaviour differed. Now the record is `tag#id.class[ siblingIndex ]`,
which separates siblings by construction. The comparison rule is asserted by a
test rather than by inspection.

**A property added to the collector could never show up.** The diff iterated
`Object.keys(baselineRecord)`, so a key present only in the new snapshot was
skipped: an old baseline compared clean against a run that recorded strictly
more. This is the same class of fault as the `--out`/`--compare` P0 — a run
reporting "none" while proving less than it claims — and it would have recurred
every time the collector grew. The diff now iterates the union of both sides and
prints `(absent)` for a key on one side only. Proved against the repository's own
previous baseline: **645 differences**, each showing the old tag path against the
new identity, where it previously said "none".

**Where this stops.** I am not expanding the collector to chase counterexamples,
per the oversight. Nothing here establishes incremental detection over the
existing browser audit, and `audit:style-render` remains optional and
project-local. The honest summary is that the tool now catches what it says it
catches, and its two most dangerous failure modes — a clean result that means
nothing — are closed.

## The hard-link alias, and a shadowing bug that hid itself

AXIOM also reported that hard-link aliases were not rejected. Confirmed, and the
cause is worth keeping because it is the kind of bug that makes a check look
present while doing nothing:

```js
try {
  const stat = await stat(resolvedPath);   // shadows the import in its own initialiser
  if (tail.length === 0) return `${stat.dev}:${stat.ino}`;
} catch { /* falls through to the path string */ }
```

`const stat` shadows the imported `stat` inside its own initialiser, which throws
a TDZ error; the `catch` that exists for *"the file does not exist yet"* swallows
it; the function returns the resolved path string instead of the inode. Every
hard-link test therefore passed the guard by falling back to exactly the
comparison the inode was meant to replace. The fix is one character — `st` — and
the lesson is not. A fallback `catch` on a path that is also the happy path means
a bug in the happy path is indistinguishable from the expected miss.

Verified in isolation before trusting it again: same inode for `base.json` and a
hard link, exit 2 with the browser never launched, and the symlink and
same-path cases still rejected. 13 CLI tests, 188 assertions in `npm test`.

Two adjacent conclusions, stated so they are not over-read:

- distinguishing nodes by identity and comparing both sides of a diff are
  correctness fixes to an optional tool, not a claim that it detects more than
  the existing browser audit;
- the collector is still not expanded to chase counterexamples, per the oversight.

## A real browser, and the first product behaviour it could actually test

Four separate "defects" this session dissolved into Chrome 92's missing features,
and one genuine product behaviour — Save-Data suppressing optional media — could
not be tested at all on it. That is a bad trade, so the tooling now carries a
current browser.

`scripts/lib/real-chromium.sh` provisions **Chromium 158.0.8127.0**
(`@sparticuz/chromium`) on first use. Two things it records so the next person
does not rediscover them: the brotli payload is a **bare ELF, not a tar** (tar
refuses it), and the binary needs the bundled **AL2023** libraries because the
system NSS is 3.22 and the binary wants newer symbols.

`scripts/save-data-check.mjs` then proves the ambient-media contract against a
running build, with a positive control:

| condition | media requests | dataSaver |
|---|---|---|
| Save-Data on | **0** | true |
| Save-Data off | **1** (`kling-hypnotic-motion.mp4`) | false |
| 2g, no flag | **0** | true |

The middle row is the point. Without it, "zero requests" is equally consistent
with correct suppression and with a page that never ran. The script fails the run
if the page did not hydrate, rather than recording a pass for the wrong reason.

**Why the connection is stubbed rather than emulated.** `CDP
Network.emulateNetworkConditions{saveData}` does not reach `navigator.connection`
in either 92 or 158 — the page sees `saveData:false, effectiveType:"4g"` no
matter what the network layer is told. Emulating it there would have tested
nothing while looking rigorous. The stub replaces the browser API the product
reads, never the product's decision.

**Two operational traps, both hit here.** A stale `next-server` holding :3100
made every JS chunk return **500 text/plain**; the app then never hydrated, and
"0 media requests" looked like a passing Save-Data result. The new server had
failed with `EADDRINUSE` while the old one kept serving a mismatched build. Any
silent zero in this environment should be read as "did the page even run?" first.

## What a current browser found that Chrome 92 could not

Running the browser audit on Chromium 158 against the real published build
surfaced a **product defect that is invisible without hydration**, plus five
audit checks that had been asserting the wrong thing.

**The 404 told crawlers to index it.** The root layout emitted
`robots: index, follow` for every route whenever indexing was enabled, and
`not-found` emitted its own `noindex`. The served HTML happened to list
`noindex` first — but 300 ms after hydration the client **removed** it and
inserted `index, follow` in front, so a 404 page ended up declaring itself
indexable. Measured, not guessed:

| moment | robots tags |
|---|---|
| domcontentloaded | `noindex`, `noindex, nofollow` |
| +300 ms (hydrated) | `index, follow`, `noindex` |

Chrome 92 never hydrated, which is precisely why it never saw this. The fix
makes `robots` per-route instead of a layout blanket: `/` and `/films` now carry
**no** robots tag (the indexable default), and `/films/not-a-film` carries exactly
one `noindex` before *and* after hydration.

**Five checks that were asserting nothing:**

- `film index filter` (5 checks) required `count > 1`, but a single analysis is
  published and the filter renders only when `films.length > 1` by design. The
  audit now states which index it is looking at, the way it already did for the
  workbench, instead of asserting a control that is deliberately absent.
- `film navigation` and four spoiler checks navigated to `/films/pilot-film`,
  a fixture that now 404s. They followed a fixture, not the published film. They
  now follow the row's real `href`, and the spoiler check measures **revealed
  text** (3 838 → 19 591 → 43 984 characters for NONE/MAJOR/FULL) instead of
  searching for a fixture sentence that no published page contains — the old
  form passed against a 404.
- `living frame A` needs a GPU context. `navigator.gpu` is present on this
  runner but WebGPU context creation fails and WebGL is absent, so three.js logs
  "running under WebGL2 backend" over a blank canvas. The check now **measures**
  the capability and records an explicit skip rather than asserting zeros.

**Result: 558 passing checks, 0 failing**, where the same audit previously
reported 17 failures against a page that had never rendered.

## four reader audits that never reached the page

`canonical-reader`, `reader-continuation`, `reader-gate-mutation` and
`reader-outline-handover` all hard-coded `http://127.0.0.1:3219` and ignored
`BASE_URL`. Nothing has served 3219 in this environment, so every one of them
navigated to a refused connection. `outline-handover` failed loudly; the others
reported journeys against an error page.

`BASE_URL` now wins, then `argv[2]`, then the old default — the same precedence
`browser-audit.mjs` and `reading-quality-audit.mjs` already use. On Chromium 158
against a clean build:

| audit | result |
|---|---|
| reading-quality | 33 results, 0 failures |
| outline-handover | 8 reader-class/viewport journeys |
| canonical-reader | 91 level/viewport/mode journeys |
| continuation | 14 PASS, 56 real consent transitions |

These are the reading checks that previously produced empty output on Chrome 92.
They now run where hydration exists, and they pass — which is a different and
stronger statement than "they did not fail".

## Closing the SEO loop: both directions, and a rule instead of a patch

Checking the inventory in one direction (sitemap → pages) is half a check. Both
directions on Chromium 158:

- every sitemap entry returns 200 and is indexable — 5 of 5;
- every linked indexable route appears in the sitemap — 0 missing.

`/films/the-truman-show/making` was in the sitemap but looked unlinked; that was
my crawler dropping `?spoilers=` from the href, not a defect. Followed by a real
click, the link leads to the page, H1 present, 85 856 characters of text.

**A test now encodes the rule** rather than the patch: no route may declare
`robots` twice, and `not-found` may declare it zero times because Next owns the
404 directive. Mutation-checked — restoring the duplicate export fails it;
restoring the file passes 271/271. The previous guard only checked that the file
*mentioned* `siteIndexingEnabled()`, which a broken value satisfies just as well.

## Reading metrics, measured rather than assumed

Before changing anything I measured the article text at 390 and 1280:

| element | measure | verdict |
|---|---|---|
| `.articleBody` | 720 px / 92 characters | top of the recommended 90–95 |
| `.articleStandfirst` | 930 px / 78 | fine |
| `.sectionIntro` | 768 px / 77 | fine |
| source-list annotations | 875 px / 112 | technical metadata, not prose |
| `.filmEntryPlateQuestion` | line-height 1.16 | display thesis line, not body copy |

Two alarms turned out to be my selector's fault, not the product's: a `p` with a
display font and 1.16 leading is a thesis line by design, and 112-character lines
inside a metadata list are byte counts and SHA-256 digests. Recording this because
"measure first" only helps if the measurement is then read against what the
element is for.

## Revoking permission must stop the bytes, not the picture

Applies PULSE 0003 and verifies SEXTANT's live-revocation case independently
rather than accepting the report. The header emblem is hovered, its clip is in
flight, then permission is revoked (Save-Data, Lite, reduced motion, hidden
tab). `pause()` keeps the in-flight request alive and the browser keeps
buffering — 45 221 bytes arrived after the toggle in my own measurement, matching
SEXTANT's figure. Only removing the source and re-running the load algorithm
aborts it.

The permission effect now calls `detachEmblemSource` instead of a bare
`pause()`, and deliberately does **not** set `emblemFailed`, so a later permitted
hover re-attaches the clip. Measured on Chromium 158:

| moment | dataSaver | `<video src>` | paused |
|---|---|---|---|
| hover, playing | false | true | false |
| Save-Data on | **true** | **false** | **true** |
| permission restored, hover | false | **true** | **false** |

**One methodological trap worth recording.** My first attempt "reproduced"
SEXTANT's defect — the clip kept playing at 45 221 bytes after the toggle — but
the fault was mine: the stub replaced `navigator.connection` without dispatching
`change`, so the provider never learned. A dead stub looks exactly like a live
bug. The second run used an `EventTarget` and dispatched a real `change`; that is
the run above. When a stub is involved, the question is not "did it fail?" but
"could it have succeeded?".

## Three places where absence of evidence read as evidence

One bounded package, as assigned: the claim layer treated "nothing recorded" as
"nothing wrong" in three related spots. All three confirmed in source before any
change, and none of them changes a single published value — which is exactly why
they survived: the data always fills the fields, so the hole was only reachable
by writing new data.

**1. `evidenceReliability` — an unstated field earned full confidence.**
The code was `basis.unrecorded?.length ? penalty : recorded`, so a basis that
never mentioned signatures scored as if it were signed. `film-package.ts`
documents an *empty list* as "complete"; an *absent* field is a different
sentence — "the ledger does not say". Three states read as two:

| `unrecorded` | meaning | information |
|---|---|---|
| `[]` | recorded who and when | full |
| `["reviewer"]` | partly missing | one step down |
| `undefined` | not stated | one step down — **not full** |

`buildReviewBasis()` always sets the list, and all 18 hand-written bases set it
too, so no real record moved. A test now pins the distinction, with the positive
control that `[]` still reaches the top.

**2. `checkCorrectionRow` — an assertion cited itself.**
`absentFromMaster` was counted among the row's "cited" grounds, so a row could
say "this beat is absent" and be accepted on the strength of that same sentence.
It now needs `absenceBasis` (`master-audit` / `frame-sweep` / `running-time`):
how the absence was established. `absentFromMaster` appears **zero** times in the
data, so nothing published changes; the hole was reachable only by writing a new
row.

**3. A corrections block supported its section by existing.**
`if (block.kind === "timeline" || block.kind === "corrections") supported = true`
made a section whose only content was "this beat is absent" count as
evidence-supported. A correction now supports its section only when a row records
evidence, a measurement, or an absence basis. A timeline still does.

**Mutation-checked, all three.** Restoring each defect individually fails its
test; restoring the file passes 275/275. The third one initially had **no** test —
the mutation passed silently, which is how I found out it was uncovered.

**The evidence audit's own reading, before and after: 43 of 44 claims overstated,
zero change.** The ledger signs nothing, so the recomputation the audit describes
(30 MEDIUM / 23 LOW, no HIGH) is already what the data does. The fix closes the
door for data that is *not* built that way.
