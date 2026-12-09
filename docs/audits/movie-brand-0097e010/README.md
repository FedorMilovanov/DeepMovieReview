# MOVIE with a camera mark — implementation notes, 0097e010 (10.12.2026)

Owner decision (#152, 09.12): public name **MOVIE**, subtitle «Кино. Человек. Истина.», a compact
cinema-camera mark beside the word on the home page, monochrome with a warm accent, readable at
30–40 px and with the word readable on a phone. PRISM draws the mark, MAX carries it everywhere, and
my line in the distribution (`7548600398`) is defects, gate sensitivity and targeted integration.

This is the integration half: a working implementation on top of `main` `8abd563`, the measurements
that decided its numbers, the gates that would have failed it, and the ones that were lying.
**Nothing here is merged into `main`.** The patch is `movie-brand.patch` in this folder, and it
applies to `main`, not to `arena/0097e010-deepmoviereview` — see “Where this sits in git”.

## 1. What the brand change actually is, measured

The lockup is a grid: column width is set by the word alone, and the colophon is told
`width: 0; min-width: 100%`, so its box *is* the word's box. That is the owner's constraint («Кино.
Человек. Истина.» not wider than MOVIE) enforced by layout rather than by tuning two font sizes
against each other. Measured ink boxes in Chromium (range rects, not element boxes):

| viewport | DPR | MOVIE pen width | colophon | inside the word's ink? | mark | header height | page `scrollWidth` |
|---|---|---|---|---|---|---|---|
| 1440 | 1, 2 | 42px → 117.6px | 8.5px → 116.5px | ✅ | 46px | 78px | 1440 (no overflow) |
| 1020 | 1 | 42px → 117.6px | 8.5px → 116.5px | ✅ | 46px | 78px | 1020 |
| 900 | 1 | 42px → 117.6px | 8.5px → 116.5px | ✅ | 46px | 78px | 900 |
| 720 | 1 | 34px → 97.2px | 7.0px → 95.2px | ✅ | 40px | 62px | 720 |
| 390 | 1, 3 | 34px → 97.2px | 7.0px → 95.2px | ✅ | 40px | 62px | 390 |
| 360 | 2 | 32px → 89.6px | 7.0px → 87.7px | ✅ | 34px | 62px | 360 |
| 320 | 2 | 32px → 89.6px | 7.0px → 87.7px | ✅ | 34px | 62px | 320 |

Two numbers are the honest ones, so they are not hidden: the colophon is **7px at 320–390px** and
**8.5px at 1440px**. At 9px under a 34px word it needed 104px against 95px of column; at 10px under
a 42px word it needed 117.8px against 115.1px. The width is a hard constraint and a longer line
cannot fit it, so the type gives way first. That is a trade the owner should *see*, not inherit:
«Кино · Человек · Истина» survives at 7px, and 7px Cyrillic with `.06em` tracking is at the edge of
legibility on a 3× phone. The alternative — a second line — violates the same constraint differently.

The wordmark is real DOM text, so it is selectable, translatable and searchable; the mark is inline
SVG with `aria-hidden`, beside the text and never inside the accessible name. The link's accessible
name is «MOVIE Кино · Человек · Истина — на главную», which contains the visible phrase verbatim.

## 2. The mark and its motion

One inline `<svg viewBox="0 0 76 72">`: dark housing, lens, two reels with five perforations each,
a lens light and a small recording dot. In rest it is a still line drawing with the light near
`opacity: .34`. On hover **with a fine pointer only** both reels turn (4.7s and 3.3s, opposite
directions, each with its own `transform-origin`), the lens light comes up to `1` and the recording
dot goes to full. `:focus-visible` starts the same motion, so a keyboard reader sees it too.

Guards, all of them inherited rather than invented:

- the provider's single `ambientMedia` decision still gates it (`data-animated` is absent when reduced
  motion, Lite, Save-Data, forced colors or a hidden tab say no);
- `@media (hover:hover) and (pointer:fine)` wraps the animation, so a tap stays a navigation;
- `@media (prefers-reduced-motion: reduce)` sets `animation: none`;
- `forced-colors` gets `CanvasText` and an outline on the mark;
- **no new bytes on any route**: the retired 144px hover MP4 and its poster are gone from the header.

Measured on the live build: rest `paused` / `paused`, hover `running` / `running` with
`matrix(0.89, 0.45, …)` on the reel transform, after pointer-out `paused` again, retired-asset
requests `0`. With `reducedMotion: reduce` the reels report `animation-name: none` both before and
after hover.

## 3. The gates: three that failed, three that were lying

**Failed correctly, now fixed at the source of truth.** `scripts/study-evidence.mjs` asserted the
header text matched `/CAUSTICS/i`. It now imports `SITE_NAME` from `src/data/site-identity.ts`, and
adds the two things the old predicate could not see: the name must be **on screen**
(`box.left >= 0 && box.right <= innerWidth`) and **topmost** at its own centre
(`elementFromPoint` resolves inside it). Direct control: with `.siteHeader .brandText{display:none}`
added under `@media (max-width:900px)`, the old-style check passes width/visibility and the new one
fails at both 390 and 320 — `display=none … topmost=false`. That is the blindness I reported on
`59ef1a5` being closed, not restated.

The same file's hover-film assertion («a failed emblem video leaves the idle face visible») had no
subject once the video was gone; it is replaced by «the mark draws in rest, spins on hover and stops
again», which asserts the drawing, both reels, the paused/running/stopped states, the light and zero
retired-asset requests.

**Was lying.** `scripts/session-evidence.mjs` banned a literal list
`DEEP WATERS|Глубокие воды|CAUSTICS` on the session surface. After a rename that check is green and
protects nothing: the new name is not in the pattern. It now reads `SITE_NAME` and bans both the
current and the retired names. Live: 0 failures.

**Was reading the wrong shape.** `scripts/homepage-audit.mjs` V07 matched
`<strong>…</strong>{" "}<small>…</small>` character for character. The new lockup is
`<strong>` + `<small>` on separate lines, so V07 reported «не найдены имя или видимый текст» on a
correct, accessible header — a false failure. It now strips tags from the whole wordmark and requires
containment, the same rule `tests/regression.test.ts` already used. Then it caught a *real* problem:
with the label «MOVIE Кино. Человек. Истина. — на главную» and the visible «MOVIE Кино · Человек ·
Истина» the middots are not contained, so the label was aligned to the visible phrase. Audit after:
**73/73**.

`tests/brand-name.test.mjs` proved it only knows the *oldest* name: a header renamed to MOVIE with
`SITE_NAME` still CAUSTICS passed. The gate's rule set now also carries CAUSTICS and Caustics (and
the `caustics-` asset prefix), and the test adds a second assertion — the identity module must export
the chosen name — so a half-done rename cannot pass. Both pass; a deliberately re-introduced
`Deep Waters` in the footer fails, as before.

`tests/regression.test.ts` had two guards pinned to the retired implementation: the
`poster="/art/caustics-emblem.png"` regex and the `detachEmblemSource` routine. Both became
assertions about the *guarantee* instead of the tag: the mark sits inside an `aria-hidden` wrapper
beside — never inside — the text, the header contains no `<video>`, `markAnimated` is still the
provider decision, the motion is hover/fine-pointer only, and the colophon's column cannot exceed the
word's. 285 pass, 0 fail (main baseline: 284 pass, 0 fail).

## 4. The rest of the public identity

Renamed with the name, not after it: footer (two places), six-lenses intro, methodology (two), films
metadata description, global error, DIVE eyebrow, illustration caption, research-quest surface, the
two «Редакция Caustics» bylines, `visual-assets` descriptions, and the six internal `/labs` back
links. `SITE_TAGLINE` is «Кино. Человек. Истина» and `SITE_TITLE_LINE` is now
`${SITE_TAGLINE}: анализ кино` — the earlier version produced
«MOVIE — Кино. Человек. Истина. — Анализ кино», two dashes and a doubled stop. Titles measured:
`MOVIE — Кино. Человек. Истина: анализ кино` on `/`, `Фильмы · MOVIE` on `/films`.

**Assets, drawn rather than described:** `src/app/icon.svg` is the camera as solid shapes (a stroke
drawing turns to grey mush at 16px, so the silhouette carries the meaning and the perforations are
the only detail that survives), `apple-icon.png` is the same geometry at 180×180, and
`public/og-home.png` (1200×630) now carries the mark, MOVIE, the colophon and
`SITE_SUMMARY`. The old card still said «DEEP WATERS / ГЛУБОКИЕ ВОДЫ» with a `DW` monogram; that was
the single most visible remnant and no text gate could see it.

**One technical identifier stays:** `studyPortholeCaustics` (class name in `scene-study.tsx` and
`bench.css`) and the `reading-quality-audit` selector that targets it. The owner's instruction is
explicit: technical asset identifiers are not renamed. It is listed here so a future search does not
“fix” it.

**Pre-existing, not caused by this:** `/` still says «Look beyond the frame» as its H1 and
`CINEMA · HUMAN NATURE · WORLDVIEW` as the kicker. That is the hero's editorial voice, not the
masthead, and it was outside this brief — but with a subtitle that no longer says «Beyond the frame»
the English H1 reads as the *old* promise. Flagging rather than changing it: it is a copy decision.

## 5. Accessibility and behaviour actually checked

- keyboard: `Tab` → the brand link, `focus-visible` starts the reels, outline visible;
- reduced motion: no animation, before or after hover;
- touch (`hasTouch`, 390/320): no hover state, the link navigates in one tap;
- no horizontal overflow at 320/360/390/720/900/1020/1440 (DPR 1, 2, 3);
- `npm run build` clean; `npm test` shows the same 7 environment failures as untouched `main`
  (lock/libc/CI-simulation tests that need the repo's own CI tooling), no new ones;
- `session-evidence`: all checks pass; `study-evidence`: 29/30 with the one failure
  («РЕД.56 reel states… draft «В разработке»») reproduced on untouched `main` — it expects a draft
  film in the reel that this content set no longer ships.

**Not checked, and not claimed:** Safari/WebKit, Firefox, a real phone, DPR 1.25 (Windows) or 1.5;
the mark's aesthetic judgement (PRISM's); trademark or domain availability. Screenshots are Chromium
at 2× on a headless Linux build.

## 6. Where this sits in git, and why the patch is against `main`

This session's branch `arena/0097e010-deepmoviereview` is **not** based on `main`: its merge-base with
`main` is the graft root, and the branch carries 35 commits over a tree from *before* the CAUSTICS
identity existed (its own header says «Deep Waters»). `main` `8abd563` is the tree that has
`src/data/site-identity.ts`. So the implementation was built and measured on a checkout of `main`,
delivered here as `movie-brand.patch` (`git am`-able, one commit, 32 files), with the audit trail in
this folder. It is deliberately **not** squashed onto the branch's older tree: that would produce a
history where the identity module appears and disappears.

## 7. What the owner needs to decide

1. **7px colophon** at ≤390px: accept it (the word wins), shorten the line, or let it wrap to two
   rows — the third is the only option that keeps both readable, at the cost of the “colophon” look.
2. The hero H1 «Look beyond the frame» next to a subtitle that no longer says it.
3. Whether PRISM's mark replaces this one. This drawing exists to prove the geometry, the pivots and
   the policy; it is deliberately plain, and swapping the SVG is a local change.
