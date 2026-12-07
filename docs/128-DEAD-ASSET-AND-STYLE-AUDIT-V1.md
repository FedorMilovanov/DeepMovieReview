# Two audits were crying wolf; what was actually dead (v1)

Status: implemented and verified on `arena/b6938c4d-deepmoviereview`.

Two repository audits had been reporting failures that nobody acted on. Both
were partly wrong, and the wrong part is why nobody acted.

## `film001` I18 — the emblem was called an orphan

The check scanned `src/data` for `/art/<file>` and `.ts` files only. The brand
emblem and its hover video are written directly into
`src/components/site-header.tsx`:

```tsx
if (!video.getAttribute("src")) video.src = "/art/caustics-hover.mp4";
poster="/art/caustics-emblem.png" width={144} height={144}
```

So the audit reported the two files that draw the brand mark on every page as
unreferenced. Acting on it would have deleted them. A dead-asset check that
cannot see the caller is worse than no check: it is confidently wrong, and the
day it is right nobody believes it.

Fixed: the walk covers `src/{data,components,app,lib}` and `.ts|.tsx|.mjs`.
After the fix it named **4** files, not 6 — the two real orphans:

```
observatory-1600.webp        124.1 KB
observatory-960.webp          57.9 KB
observatory-mobile-540.webp   27.7 KB
observatory-mobile-720.webp   39.0 KB
                             ---
                             248.7 KB
```

The home cover comes from `/covers/*` via `observatory-manifests.ts`; these four
had no caller in any source file, data file, script or test. Removed; all four
now 404 and no page changed.

`film001`: **73/73**, up from 72.

## `premium` CR11/CR12 — a live class called dead, and real dead ones hidden behind it

Same shape twice:

| Class | Reported dead | Reality |
| --- | --- | --- |
| `claimLedger` | yes | **live** — 113 elements on the rendered reader |
| `spoilerControl`, `spoilerOptions` | yes | **live** — `class="spoilerControl"` on every film page |
| `studyShell` | yes | **live** — `scene-study.tsx` |

CR11 compared the article stylesheets against a hand-picked list of files, so a
class emitted by any component outside that list looked dead. CR12 compared art
files against four data files, so `site-header.tsx`'s own references were
invisible — the same blind spot as I18.

Both now resolve against the whole `src` tree. That turned the report from 6
"dead" classes (4 of them alive) into **2 actually dead**: `diveHomeLegend` and
`diveRailFuture`, neither emitter anywhere. Removed.

## The three findings worth acting on

- **The emblem PNG → WebP.** 144×144, used only as a `poster`. 37.6 KB → 6.3 KB
  (**−83 %**) at the same dimensions, quality 90. `IM03` forbids PNG in `art`
  for exactly this reason. The poster attribute, its pin in
  `reading-quality-audit.mjs` and the regression regex were updated together;
  deleting the PNG without the pin would have broken a gate.
- **`#f2eee6` duplicated `--ink-1`** in five rules of `cover-reel.css`. Now
  `var(--ink-1)`, so a palette change moves them too. (`CR07`)
- **Dead rules removed**, not just their class names: `.articleSpoilerBar`,
  `.articleVerdictCore`, `.articleVerdictBody`, `.articleSupportSingle`,
  `.articleAnalysis`, `.diveArtMeta`, `.diveHomeLegend`, `.diveRailFuture` and
  their media-query arms.

`premium`: **96/100**, up from 90.

## Verified on the served build

```
/art/caustics-emblem.webp   200  image/webp   6 460 B
/art/caustics-emblem.png    404
/art/caustics-hover.mp4     200  video/mp4   45 221 B
/art/observatory-*.webp     404  (all four)
header markup: poster="/art/caustics-emblem.webp"
```

Gates: typecheck 0, lint 0/0 (269 files), style contract 74 CSS,
`npm test` 175/175 + 268/268, `audit:film001` 73/73, `audit:premium` 96/100.

## What was deliberately not chased

`LA08` (44 unique px values), `LA09` (15 breakpoints) and `MO04` (36 literal
durations) remain. They are true statements about the stylesheet, and every one
of them is a refactor whose risk is visual regressions across surfaces this
sandbox can only partly render. The audit scores them; a reviewer can decide.
Turning them green by editing the audit would be the exact behaviour the rest
of this document is about.
