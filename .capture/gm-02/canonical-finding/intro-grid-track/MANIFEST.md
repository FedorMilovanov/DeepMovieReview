# РЕД.114 — a single-column grid must take its track from the container

**Wave 42.** Product commit `aeec97c` on `arena/dcd061ab-deepmoviereview`, parent
`28f75728`. Transfer pair **C54 / C54b** for PR #160, rehearsed on head
`662d28783396b4506db522091ea442ba844a01f5`.

## The defect

Every lab `.intro` is `display:grid` with no explicit `grid-template-columns`,
so its implicit column is `auto`. A grid item's automatic minimum size
(`min-width:auto`) is its **min-content contribution** — for the H1 that is its
longest unbreakable segment. The track therefore cannot shrink below that word,
and the container's own definite width, `min(100%, var(--container-max))`, is
simply ignored. All three items (kicker, H1, lede) overflow to the right.
`.appShell{overflow:clip}` cuts them, so `scrollWidth == clientWidth` and every
page-level spill check reports clean — `pageSpill` was **0 in all 280** whole-page
cases.

This is the grid analogue of РЕД.112. There an `aspect-ratio` transferred a
height floor into the **width**; here an `auto` track transfers a word's
min-content into the **track**. Both are cured by removing the auto minimum.

## Text-only zoom squeezes from both sides

The word grows with the root font size. The container **shrinks**, because
`--gutter` is `clamp(1rem, 5vw, 1.4rem)` and its rem floor grows too. Observatory
intro at a 320px viewport:

| zoom | root | auto track | container | characters cut |
|---|---|---|---|---|
| 1 | 16px | 288.0px | 288px | 0 |
| 1.25 | 20px | 331.9px | 280px | 11 |
| 1.5 | 24px | 396.9px | 272px | 44 |
| 2 | 32px | 523.8px | 256px | 88 |
| 2.5 | 40px | 657.8px | 240px | 130 |
| 3 | 48px | 790.8px | 224px | 154 |

## The fix, and why both halves are needed

On all six lab modules:

```css
.intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  overflow-wrap: break-word;
  …
}
```

The perturbation decomposed it (`perturbation.json`, 6 cases, one per lab):

| step | track | loss |
|---|---|---|
| shipped `auto` | = widest segment | 6/6 lose |
| bare `1fr` | **unchanged** — still the min-content floor | 6/6 lose |
| `minmax(0,1fr)`, no wrap | pinned to container | 6/6 still lose (the word overflows the *item*) |
| `minmax(0,1fr)` + `break-word` | pinned | **0/6** |
| `minmax(0,1fr)` + `anywhere` | pinned | **0/6** |

`break-word` was chosen over `anywhere` because it does not change min-content
sizing anywhere else. The mechanism identity — used `auto` track equals the
widest unbreakable segment, measured independently with a nowrap probe — holds
**6/6**. The first run reported 5/6: the narrative lab's longest word is
`good-to-bad`, which may break after each hyphen, so its contribution is
`max("good-", "to-", "bad")`, not the whole token. The probe now measures
segments.

## Measurement

Per character against the viewport, 6 labs × 8 widths × 6 zoom levels = **288
cases**.

| | losing cases | characters |
|---|---|---|
| base | **69 / 288** | **3545** |
| fixed | **0 / 288** | **0** |

Per lab (base → fixed): living-frame 2→0, six-lenses 13→0, moral-lens 14→0,
scene-autopsy 13→0, narrative 8→0, observatory 19→0. A clean worktree at
`28f75728` reproduced 69 / 3545 exactly (`intro-loss-base-clean.json`).

## Value preservation

- **48/48** zoom-1 cases identical in **both** the used track and the intro width.
- **70/70** screen A/B cases byte-identical over the full per-element identity +
  geometry corpus — **33,091 elements**, 0 changed.
- **164/164** printed pages text-identical, hairline inventory **±0**, A/A clean.
- Mutation **14/14 killed**, spread across all six carriers, including
  `minmax(auto,1fr)`, `minmax(min-content,1fr)`, a forced `nowrap` heading, and
  deleting one module's `.intro` outright (the family-coverage assertion fires).

## Guard

`tests/regression.test.ts` — *"a lab intro grid takes its track from the
container, not from the longest word"*, 4045 B. It **discovers** lab modules with
`readdirSync`, so a new lab with an unpinned `.intro` fails automatically, and it
asserts the family has not shrunk below six. It requires `minmax(0, 1fr)`
specifically — a bare `1fr` is rejected, because the perturbation proved it does
not work.

## Out of scope: the same mechanism elsewhere

`residual-family/` holds the whole-page census. Over 14 routes × 5 widths × 4
zooms = 280 cases, characters lost past the viewport went **15,605 → 14,200**
after C54. The residual belongs to other owners of the identical mechanism and
is **recorded, not fixed**:

- `HEADER.sectionShell.articleHeader` — the film article header, track 317.4 in
  256 at 320/z2, the single largest contributor
- `DIV.observatoryEditorial`, `SECTION.observatoryHero`, `DIV.sixLensesInner` —
  the homepage
- `DIV.spoilerHeading`, `DL.evidenceMapMeta`, `OL.dtwqaa_eventRail`,
  `DIV.*_ruleGrid`, `DIV.*_targetGrid`, `A.articleEntryLink`, `LI` — inner grids
  in the article and in the labs themselves

`grid-census-base.json` lists every offending single-track grid with its track,
container width and overflow, keyed by owner, so the next wave starts from a
map rather than a search. `grid-census-single-pass.json` records a trap: a
single runtime pass of the cure only removed 15% of the loss, because pinning an
outer grid re-sizes the inner ones and creates offenders that were not in the
original list. Any bulk attempt must iterate to a fixed point.

## Files

| file | what it is |
|---|---|
| `intro-loss-{base,base-clean,g1,fixed,head-c54,head-noc54}.json` | 288-case sweeps |
| `perturbation.json` | five-step decomposition, 6 labs |
| `mutations.json`, `mutation-proof.py` | 14 mutants across six carriers |
| `screen-ab.json`, `screen-{base,fixed}.json.gz` | 33,091-element corpus diff |
| `paper-ab.json`, `paper-ab.py` | 164-page print diff with A/A |
| `gates.json`, `head-verification.json`, `repo-verification.json` | gates and transfer |
| `intro-track-before-after.png`, `shot-*.png` | visual evidence |
| `candidates/g1-pinned-track.css` | the injected candidate |
| `C54-*.patch` | the transfer pair |
| `probe-*.mjs` | every probe |
| `residual-family/` | the untouched remainder of the mechanism, mapped |

## Not verified locally

Native browser zoom (root-font scaling was used, i.e. text-only zoom);
Firefox/WebKit/Safari; real GPU; field INP/LCP/Lighthouse; real-device touch and
AT; OS forced-colors; CPU throttling; full CI; real printing; other paper sizes.
