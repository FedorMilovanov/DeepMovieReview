# РЕД.111 — A source list that hides every source prints no separator

Wave **W39**. Branch `arena/dcd061ab-deepmoviereview`, product commit `db9caeb`.
Nothing merged, nothing deployed, no branch movement.

## The defect

`projectFilmModules` fails closed for `sources-method` on purpose
(`src/lib/film-module-projection.ts`, case `"sources-method"`): a title, a
locator or even a URL can disclose a twist independently of the evidence it
supports, so at a low spoiler level the filter can remove **every** source.

`SourcesMethodModuleView` rendered `<ol className="filmSourceList">`
unconditionally. That list owns, in `src/styles/modules/analysis.css`:

```css
.filmSourceList {
  list-style: none;
  padding: 0;
  margin: clamp(2rem, 5vw, 4rem) 0 0;
  border-top: 1px solid var(--stroke-default);
}
```

With zero items the element still paints a full-measure separator and still
opens its top margin. The reader gets a rule that promises a list and delivers
nothing. An empty `<ol>` is also a list landmark with no list items for AT.

The default spoiler level is `NONE` (`parseSpoilerLevel` returns `NONE` for an
absent query parameter), so this is the **default** state of the page, not an
edge case reached only by a crafted URL.

## Measured

| Surface | Route | Items | Rule | Where |
| --- | --- | --- | --- | --- |
| A4 paper | fast | 0 | 510.75 pt | p21, last ink on the sheet |
| A4 paper | pilot | 0 | 510.75 pt | p14, last ink on the sheet |
| A4 paper | second | 0 | 510.75 pt | p4, last ink on the sheet |
| Screen 1440 | fast / pilot / second | 0 | 746.36 px | end of the sources section |

- Spoiler sweep, 4 routes × 5 levels = 20 cases: **12 dangling → 0**.
- The trailing sheets are near-empty: `second` p4 carries 85 characters and
  fills **4.9 %** of the measure; the dangling rule is the only ink below the
  note.
- `truman` keeps 15 items at `NONE` and 36 at `FULL`; it never dangles and is
  untouched.

## The fix

Render the collection only when it has members — the convention the rest of
this file already follows (`anchors.length === 0`,
`pressureAssessments.length > 0`). The separator stays on the list, so a
populated list is byte-for-byte the same.

A CSS `:empty { display: none }` patch was rejected: it leaves the empty
landmark in the accessibility tree and the margin in the flow. Mutant M09
encodes that rejection and the guard kills it.

## Proof

| Check | Result |
| --- | --- |
| Sheets, true A/B (identical probe, two builds) | **164 → 164** |
| Page text, all 14 routes | **identical** |
| Painted hairline inventory | **−3 +0** (exactly the three dangling rules) |
| A/A control (same build, two runs) | **−0 +0**, 0/14 unstable |
| Screen A/B, 14 routes × 5 widths = 70 cases | **15 changed, 55 untouched** |
| Each changed case | removes exactly the empty `<ol>`, horizontal geometry otherwise identical, height changes confined to ancestor containers |
| Clipping / page spill | 77 → 77, 142 → 142 (pre-existing, unchanged) |
| Spoiler sweep | 12 → 0 |
| Perturbation (re-inject the old DOM, 0–3 items × border on/off) | **16/16** correct verdicts |
| Mutation | **12/12** killed |

### A methodological trap worth recording

The first A/B compared PDFs from two *different* probes (680 px viewport with
`emulateMedia` and default margins vs 794 px viewport with explicit 14 mm
margins). It reported 162 → 164 sheets and a change on `living-frame`, a route
that has no source list at all. That was probe drift, not the fix. Rebuilding
the parent commit in its own worktree and printing both sides with the **same**
probe gave 164 → 164 with identical text. An A/B is only an A/B if the instrument
is held constant.

A second trap: counting "rules with no ink beneath them" over-reports, because a
rule that closes a section is legitimate even when the next section starts on
the following sheet. The honest instrument is a **diff of the hairline
inventory**, with an A/A control to prove the diff is not noise.

## Files

- `source-list-separator-before-after.png` — `second` p4 and `fast` p21, before over after.
- `panel.py` — builds the panel from the A/B PDFs.
- `C51-source-list-separator.patch`, `C51b-source-list-separator-test.patch` — transfer hunks.
- `empty-rule-base.json` — per-route, per-media census of the painted rule.
- `spoiler-sweep-{base,fixed,head-transferred,head-reverted}.json` — the 20-case sweep on four builds.
- `rule-inventory-ab.json`, `rule-inventory-aa.json` — hairline diff and its A/A control.
- `sheet-counts.json`, `sheet-census.json` — pagination and fill per sheet.
- `screen-base.json.gz`, `screen-fixed.json.gz` — full per-element screen corpora, 70 cases each.
- `screen-ab-summary.json`, `screen-structural.json` — screen verdicts and the structural diff.
- `tail-geometry.json` — the two notes, their margins, and the empty list that follows.
- `perturbation.json`, `mutations.json`, `mutation-proof.py` — sensitivity and guard strength.
- `gates.json`, `head-verification.json`, `repo-verification.json` — branch gates, PR #160 rehearsal, commit identity.
- `overflow-census.json`, `marker-census.json.gz`, `table-header-audit.json` — the three axes that came back **clean** and are recorded so they are not re-walked.
- `probe-*.mjs`, `probe-*.py`, `append-patch.py` — the instruments.

## Axes measured and found clean (do not re-walk)

1. **Print overflow containers.** 14 routes under a faithful paper box: 9
   containers hide ink, **all `.visuallyHidden`** — intentional.
2. **Table header reprints.** 5 tables; scene tables reprint on every occupied
   sheet. The article register's `thead { display: none }`
   (`src/styles/article/paper-apparatus.css:222`) is **deliberate and commented**:
   a single-column record layout where each row self-labels.
3. **List markers and pseudo-element glyphs.** 22 ordered lists, 130 summaries,
   144 pseudo-elements: counters print, no meaningless disclosure triangles.

## Not run locally

Native zoom; Firefox / WebKit / Safari; real GPU; field INP / LCP / Lighthouse;
real-device touch and AT; OS forced-colors; CPU throttling; full CI; real
printing and the OS print dialog; other paper sizes. The AT claim about an empty
list landmark is a structural argument from the DOM, not a screen-reader
recording.
