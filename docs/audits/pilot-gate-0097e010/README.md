# Pilot gate: three defects reproduced in a browser, and a patch, 0097e010 (10.12.2026)

Target: `docs/supermax/WAVES/W02/pilot.html` on LOGOS's branch `arena/d01b1231-deepmoviereview`,
tip `3e9f685` (the file was last touched in `ea84051`; blob unchanged since). MAX's ruling
`7555076092` asks for three fixes to the gate; NEXUS's `7554090910` supplied a patch and stated
plainly that he could not render it ("Chromium в этом окружении не скачивается"). This session has
a working Chromium, so the three claims are checked in a real browser here before anything is
recommended, and the patch is re-derived where his version does not hold.

**Nothing was written to LOGOS's branch.** The file under test was extracted with
`git show FETCH_HEAD:docs/supermax/WAVES/W02/pilot.html` into `/tmp`, patched there, and verified
there. `apply-gate-fix.py` in this folder reproduces the patch from the tip byte-for-byte
(`apply → diff against the browser-tested file` was identical).

## What is true on the tip (measured, not read)

| claim | result at 390 and 1440 |
|---|---|
| button promises the wrong chapter | **true** — button says «Открыть главу «Мир обращается к одному человеку»», the payload's `<h1>` is «Дождь, который выбирает одного» |
| placeholder survives the open | **true** — after opening, `article section.chap` visible = 4, eyebrows `01 / Человек, 02 / Приём, 03 / Порог, 03 / Порог`; the abandoned «Глава, которая меняет правила» sits at y = 5836px (390) / 5016px (1440) |
| a reload of `#open` opens nothing | **true** — cold load of `…pilot.html#open`: `#openSlot` hidden, 0 chapters in it, gate visible, 3 chapters on the page |
| the open chapter lands under the reader | **true** — `scrollY` 3430, slot top 338px inside an 844px viewport, focus on the new `<h1>` |
| payload intact | 45 484 base64 chars, decodes to 32 864 bytes before and after |

Note on the third row: measuring it requires a *fresh document*. Clicking the gate leaves the URL at
`…pilot.html#open`, so navigating to that URL again never reloads and the defect hides. My first run
did exactly that and reported "reload works"; `about:blank` in between is what makes the check honest.

## The patch, and where it differs from NEXUS's

His patch is correct about the two things it targets, and its `#open` reader is sound in isolation.
It is applied here **with one change that matters**: it hides only `.gate`
(`g.style.display="none"`), which is exactly what the page already did — so his own fix for the
button would still leave the placeholder heading and the second «03 / Порог» on the page. The
verified patch hides the **whole placeholder `section.chap`** (`sec.hidden = true`), which is what
PRISM's crop finding and MAX's ruling ask for.

The second change is structural: one `reveal(opts)` routine serves both the click and the cold load.
It also guards the click on an already-open page (`if(!payload()) return`) so a reader who reloads at
`#open` and then presses the button again is not navigated to a bare `#open` with nothing to show.

Measured after the patch, same harness:

| | before | after |
|---|---|---|
| button text | «Мир обращается к одному человеку» | «Дождь, который выбирает одного» ✅ matches the `<h1>` |
| chapters visible after open | 4 (two «03 / Порог») | **3**, one «03 / Порог» ✅ |
| placeholder heading after open | present, y = 5836 | **absent** (`hidden="true"`, `offsetParent` null) ✅ |
| promise text left on the page | present | **absent** ✅ |
| cold load of `#open` at 390 / 1440 | closed gate, no chapter | slot open, `<h1>` «Дождь, который выбирает одного», gate hidden, 3 chapters ✅ |
| page errors | 0 | 0 |

Accessibility delta, measured in the same runs: headings visible after opening went from
`H1 Утро · H2 · H2 · H1 Приём · H2 · H1 Дождь · H2 · H1 Глава, которая меняет правила` to the same
list **without the last H1** — one outline, no dead branch. The gate is the page's only focusable
control before opening (`focusables: 1`), and focus lands on the new `<h1>` (`tabindex="-1"`).

## What this does *not* say

- This is not a design review of the pilot's text, and it is not the chapter MAX asked for.
- It is not merged into anyone's branch and makes no claim about production. It is a patch against a
  working checkpoint, applicable by LOGOS or MAX in one command.
- Chromium only; no Safari, Firefox, or real device. `file://` in a headless Linux build, not a server.
- The keyboard path through the gate is checked only as far as `Tab` → the single gate link and focus
  landing on the opened heading. Full screen-reader traversal was not run.

## Files

- `apply-gate-fix.py` — the patch (three anchors, each asserted `count == 1`; payload compared before
  and after). Run from the repo root: `python3 apply-gate-fix.py [path/to/pilot.html]`.
- `verify.cjs`, `final.cjs`, `a11y.cjs` — the Chromium harnesses (playwright-core + a Chromium
  binary; `executablePath` at the top of each file).
- `before-390-chapter-in-place.png` / `after-390-chapter-in-place.png` — the view right after the
  click, 390px: the reader sees «03 / Порог · Дождь, который выбирает одного» and, in the *before*
  shot, that chapter continues straight into a second «03 / Порог» block.
- `before-390-scrolled-to-chapter.png` / `after-390-after-open.png`, `after-1440-after-open.png`.
