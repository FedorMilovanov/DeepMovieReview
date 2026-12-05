# РЕД.110 — a checksum prints every character it owes

**Wave** W38 · **Branch commit** `e71e126` · **PR #160 head** `9c63e19e9ae6032e2510c762e6d74f5d97593f78`
**Carrier** `src/styles/modules/provenance.css` (new owner, 57 lines) + one import in `src/styles/film-modules.css`
**Guard** `tests/regression.test.ts` — `"a checksum prints every character it owes, on paper and on screen"` (99 lines, 5422 B)

---

## The defect

The edition record carries a SHA-256: 64 hex characters, no space, no hyphen, no
break opportunity. It is the one string in the journal whose whole purpose is to
be compared character by character against a file on disk.

Measured on A4, `printBackground:false`, over fourteen routes: the Truman source
locator on sheet 17 printed

```
E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124
```

— **58 of 64 characters**. The tail `B3B575` appears nowhere on that sheet. The
line's ink ends at **x=553.98pt** against a measure edge of **553.4pt**: the glyphs
run off the stock and are gone.

## Why it survived thirty-seven waves

A guard already existed. `src/styles/modules/responsive.css` grants
`overflow-wrap:anywhere` to both provenance cells — but inside
`@media (max-width:720px)`.

**Marker rules printed on the sheet** settle what the printer actually does.
Five bands were declared, each printing a different string; the sheet reports
`MQ-794to800` at *both* viewport 680 and viewport 794. A drawn full-width ruler
measures **510.75pt**. So:

| | media-query width | content box |
|---|---|---|
| A4 paper | **794 px** (full page) | **680 px** (510.75 pt between the 15 mm margins) |

Paper gets the wide-screen cascade in a narrow box — **the one combination no
viewport reproduces**:

- viewport 680 + print → `max-width:720px` matches, the guard fires, single column, token fits;
- viewport 794 + print → media queries correct, but the column is 592 px and the token fits;
- real A4 → guard inert **and** column 505 px → truncated.

Every earlier probe used one of the first two. Both report a clean sheet.

A faithful paper DOM (`probe-paperdom.mjs`) reproduces it: viewport 794 for the
media queries, root constrained to 680 px for the content box. It reports
`overflow-wrap:normal`, `scrollWidth 561 / clientWidth 505`, token right 732.4 px.

## The screen is not innocent either

Between **721 px and ~900 px** the same cell computes `overflow-wrap:normal`, the
token renders 618 px wide in a 479–603 px column, and `.appShell{overflow-x:clip}`
cuts it **with no scrollbar**. At 768 px the token's right edge is 829.9 px
against a 768 px clip — unreachable ink.

## The second, measured reason to include the edition cell

On paper `.filmMethodMeta` is two 338.5 px columns. Its checksum line runs from
x=57.9 pt to **477.4 pt** — straight through the neighbouring column's x-range
(312.9 pt+). It survives today only because the revision-date cell beside it is
short.

Give that neighbour one realistic extra line of prose and the two inks
**overprint**: 164.56 pt of shared horizontal extent, 5.7 pt and 3.45 pt of shared
vertical extent. With the carrier: **2 pairs → 0**.

A 50 %-of-line-height overlap threshold *misses* this. Two 11.7 pt lines sharing
5.7 pt still draw glyphs on top of each other. `probe-collision.py` uses 2 pt.

## The carrier

```css
.filmMethodMeta > div,
.filmSourceList li > div {
  overflow-wrap: anywhere;
}
```

Unconditional. Not a responsive tweak: a long token needs a break opportunity at
**every** width, and `anywhere` breaks only when the token would otherwise
overflow, so ordinary prose is untouched. `word-break:break-all` was rejected —
these cells hold Russian prose too.

The grant lives in its own owner because `analysis.css` was at 410 lines and the
style contract caps a sheet at 450; the comment block would have breached it.
`film-modules.css` imports `provenance.css` **after** `responsive.css` so the
unconditional grant is not shadowed by the breakpoint-scoped copy.

## Verification

| | before | after |
|---|---|---|
| owed occurrences | 2 | 2 |
| truncated | **1** | **0** |
| lines past the measure | 1 | 0 |
| sheets | 162 | **162** |
| routes with a line-sequence change | — | **1 of 14** (truman p16, p17) |
| folios | — | 162/162 |
| РЕД.109 crossing / violations | 0 / 0 | **0 / 0** |
| overprinting pairs | 0 | 0 |
| stress collisions | 2 | **0** |

**Perturbation** — a spacer of 0/4/8/12/16/20 mm moves every record to a different
offset on the sheet: the locator is truncated at **all six** offsets without the
rule, whole at **all six** with it. 19 sheets at every offset, before and after.

**Screen** — 140 route×width cases, **0 geometry changes**, 0 print-MQ leaks. The
same instrument detects a 1 px padding change in **10 of 10** truman widths, so
the zero is a result, not a blind spot. Token past the clip: 721/768/820 → none.

**Gates** — regression **226/226** (base 225), style **97**, node **159**, eslint 0
errors, build 0. **Mutations 31/31 caught, 0 survived, 0 no-ops.**

**Head transfer** — C50 + C50b on `9c63e19`, chain
`C43 → C48 → C48b → C49 → C49b → C50 → C50b`, all clean. Carrier and guard
byte-identical. Head gates: regression **268/268** (base 267), style **101**, node
**165**, build 0.

## Two traps worth remembering

1. **A document-wide token search reports WHOLE when any copy printed intact.**
   The checksum appears twice; the healthy edition cell masked the clipped
   locator. `probe-occurrences.py` anchors each occurrence by the 48 characters
   that precede it *in its own element* and reads what follows.
2. **"Absent from the PDF" is only a defect if no ancestor explains it.** The
   completeness census found 1397 screen leaf blocks, 53 absent by design, 15
   unexplained — and an ancestor walk **under print media** explained 14 of those
   15 as intentional `display:none`. Exactly **1** was a real loss.

## Files

| file | what it holds |
|---|---|
| `provenance-checksum-before-after.png` | the panel: locator before/after, edition cell before/after, measure edge drawn |
| `panel.py`, `panel-subject.json` | how the panel was made and what it shows |
| `intervention-audit.json` | 14/14 routes identical untouched vs details-forced — earlier probes masked nothing |
| `completeness-census.json` | 1397 leaves → 53 by design → 15 unexplained → 14 intentional → **1 real loss** |
| `absence-reasons.json` | the ancestor walk under print media for each unexplained absence |
| `overflow-census.json` | 229 overflowing elements, 14 routes × 9 cases |
| `media-query-bands.json` | the guard's behaviour at 9 screen/print widths |
| `faithful-paper-dom.json` | viewport 794 + root 680 px — the DOM that tells the truth about paper |
| `screen-width-sweep.json` | 13 widths, token right edge vs the shell clip |
| `occurrence-audit.json` | per-occurrence verdicts for base/g1…g5/ship/final |
| `line-sequence.json` | ordered (x, text) comparison, base against every candidate |
| `perturbation.json` | six offsets, before and after |
| `stress-collision.json` | the edition cell's proven overprint |
| `overprint.json` | 0 pairs on the shipped output, before and after |
| `carriers-tried.json` | g1…g5 and the sensitivity control, with reasons |
| `candidates/` | the six candidate sheets |
| `screen-base/final/sens.json` | per-case screen records (geometry replaced by its count) |
| `mutations.json`, `mutation-proof.py` | 31 mutants and the harness |
| `gates.json`, `head-verification.json`, `repo-verification.json` | the numbers above, as data |
| `probe-*.mjs`, `probe-*.py` | every probe, runnable |
