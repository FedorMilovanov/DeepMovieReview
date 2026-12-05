# РЕД.112 — The living frame fills its track instead of inventing a width

Wave **W40**. Branch `arena/dcd061ab-deepmoviereview`, product commit `0aca522`.
Nothing merged, nothing deployed, no branch movement.

## The defect

`src/components/labs/living-frame-lab.module.css` `.frame` paired
`aspect-ratio` with a definite `min-height` and left `width: auto`:

```css
.frame { aspect-ratio: 2.39 / 1; min-height: 310px; overflow: hidden; }
@media (max-width: 720px) { .frame { aspect-ratio: 4 / 3; min-height: 390px; } }
```

When the containing track is too narrow to reach `min-height` at that ratio,
the ratio transfers the height back into the **width**:

| Branch | Arithmetic | Used width |
| --- | --- | --- |
| ≤ 720px | 390 × 4/3 | **520 px** |
| > 720px | 310 × 2.39 | **740.9 px** |

The frame then overflows its own section — **232 px** at a 320 px viewport —
and `.appShell { overflow: clip }` (`shell/header.css:20`) cuts it with no
scrollbar. `document.documentElement.scrollWidth` equals `clientWidth` at
**every** width measured, so page-level spill checks report clean.

### What the reader loses

Characters counted against the viewport edge, per occurrence:

| Width | Caption | Meta line |
| --- | --- | --- |
| 320 | `hority` (…AUTHORITY) | — |
| 360 | `ty` | — |
| 721 | `rity` | `TION` |
| 740 | `y` | `N` |

**721 px is a breakpoint cliff.** At 720 the frame fits exactly (675.2 inside
675.2). At 721 it jumps to 740.9 inside 677.8 — overflowing by 63.1 px and
cutting both lines.

The artwork was cut too: at 320 px the moon and the second subject were
entirely off-screen. See `shot-base-320.png` against `shot-fixed-320.png`.

## The fix

`home/hero.css:87` **already documents this exact mechanism and its cure** for
`.livingFrame`:

> Pin the used width to the containing track: aspect-ratio + a definite
> min-height otherwise transfers into a ~598px min-content/used width that
> overflows narrow tracks (silently clipped by .appShell).

The lab's own frame was missed. Apply the same pin — `width: 100%` with
`min-width: 0` — keeping both height floors and both crops. The ratio can then
only ever derive the height.

## Proof

| Check | Result |
| --- | --- |
| Family census: every `aspect-ratio` + `min-height` box, 14 routes × 11 widths | 40 frames, **7 transferring → 0** |
| All 7 were this one rule | yes |
| Width sweep, 18 widths, character survival | **4 with cut text → 0** |
| Overflow past parent | up to 232 px → **0 at every width** |
| Screen A/B, 70 cases | **3 changed**, all `living-frame` (320/390/768) |
| Each changed case | 16 elements, every one the frame or its own art; **no element added or removed**, document height unchanged |
| Past-viewport elements | **142 → 121** |
| Clipped containers | **77 → 75** |
| Paper | **164 → 164** sheets, all text identical |
| Perturbation | **28/28** |
| Mutation | **14/14** |

Wide widths are untouched: 800 → 752, 900 → 846, 1024 → 962.6, 1440 → 1353.6,
identical before and after.

### Perturbation is an arithmetic proof, not a toggle

On the fixed build the ratio was handed back its freedom (`width: auto`) at four
viewports with five height floors. The measured width matches
`max(inner, min-height × ratio)` in **all 28 cases** — 390 × 4/3 = 520,
310 × 4/3 = 413.3, 500 × 4/3 = 666.7, 390 × 2.39 = 932.1, 500 × 2.39 = 1195 —
and the verdict follows the prediction. With the width pinned, a 500 px floor
still produces zero overflow.

### A probe bug worth recording

The first perturbation run scored 16/28. The probe tried to detect whether the
author declared `width: auto` by reading `getComputedStyle(el).width` — which
resolves to the **used px value**, never the keyword. The detector was therefore
always "pinned" and predicted zero overflow for every transferring case. The
independent variable has to come from the injected declaration, not from a
computed style that has already resolved it.

## Files

- `frame-width-before-after.png` — 320 px and 768 px, before over after.
- `shot-{base,fixed}-{320,768}.png` — the raw screenshots.
- `width-sweep-{base,fixed,head-transferred,head-reverted}.json` — 18 widths on four builds.
- `family-census-{base,fixed}.json` — all 40 frames, 14 routes × 11 widths.
- `overflow-census-base.json` — 231 past-viewport elements classified by what explains them.
- `ancestor-chain.json` — the box chain that identified `.frame` as the culprit.
- `caption-geometry.json` — the flex items and their min-content behaviour.
- `screen-ab.json`, `screen-{base,fixed}.json.gz` — 70-case screen comparison and corpora.
- `paper-ab.json` — 164 sheets, text identical.
- `perturbation.json`, `mutations.json`, `mutation-proof.py`.
- `candidates/` — g1 `width:100%`, g2 `max-width:100%`, g3 `inline-size:100%`, g4 with `box-sizing`.
- `gates.json`, `head-verification.json`, `repo-verification.json`.
- `C52-frame-width.patch`, `C52b-frame-width-test.patch`.
- `probe-*.mjs` — the instruments.

## How the axis was found

The screen overflow census classified 231 past-viewport elements across 14
routes × 7 widths. All but **2** were explained: a scroll container (the cover
reel, the lens rail), a decorative layer with no text, or `.visuallyHidden`.
The 2 unexplained ones were the same caption at 320 and 360 px. That single
thread led to the frame, and the family census then showed it was the last
unpinned frame in the product.

## Integrator note — C40 blocked on the current head

`C40-lab-entries-on-paper.patch` **does not apply** on `1aff70f`. It spans four
lab modules; its living-frame hunk succeeds at offset +13, but the
relationship-observatory hunk fails because the expected
`.selectedEvent, .dimensionTable { forced-color-adjust: auto; }` context is
absent. The patch is all-or-nothing blocked, so the four labs print without
their РЕД.100 paper re-admission, and `C40b`'s guard would fail if appended
alone. `C40b` was deliberately **not** left in the rehearsed chain. This needs a
per-file split or a re-cut against the current head — left to the integrator,
not resolved here.

## Not run locally

Native zoom; Firefox / WebKit / Safari; real GPU; field INP / LCP / Lighthouse;
real-device touch and AT; OS forced-colors; CPU throttling; full CI; real
printing and the OS print dialog; other paper sizes.

## Observation, not a fix

`src/components/analysis-workbench.module.css` `.frame` carries the same
unpinned pattern (`aspect-ratio` + `min-height`, no declared width). The
component `AnalysisWorkbench` is **not imported anywhere** and renders on no
route, so it is not a live defect. Recorded, not touched.
