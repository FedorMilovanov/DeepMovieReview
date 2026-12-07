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

## Not fixed, on purpose

The 135 short links are a real touch-target failure and it is not fixed here.
The fix is either to restore `articleSupportSingle` in the markup or to apply
the 44px rule to `.articleSupport a` — and both change the height of a
disclosure that appears 98 times on one page and sit inside the print layout
that this session has already broken once. That is a visual change a reviewer
should approve, not a side effect of an audit. The finding is filed with exact
counts and the exact dead selector so the fix is mechanical when someone takes
it.

Also not fixed: the eight dead classes from the withdrawn sweep, now measured
properly rather than by regex — **112 class selectors** in `src/styles` match no
element in `src`. Most are from lab routes and older reader iterations. None is
harmful, some may be lost intent like `articleSupportSingle`, and telling which
is which requires reading each rule against its history. `audit:premium` will
report the eight it knows about; that is the honest state.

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
