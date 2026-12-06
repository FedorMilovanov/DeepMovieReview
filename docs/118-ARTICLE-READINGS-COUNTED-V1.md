# The audit counted the article's readings as zero (v1)

Status: implemented and verified on `arena/b6938c4d-deepmoviereview`.

## The defect

`scripts/evidence-confidence-report.mjs` passed a **literal** to
`articleSurfaceReach`:

```js
const articleReadingsRendered = 0;
```

So the report answered its own central question — «how many citing regions
publish a reading beside the claim?» — with a constant, while the reader page
had been printing those readings since the reach change landed. Measured on
the production build before the fix: **7 / 26 / 54 / 106 / 113** elements with
class `claimLedger` across NONE…FULL.

The report said:

```
article surface: NONE 6 · MINOR 21 · MAJOR 53 · ENDING 107 · FULL 119
claims published with no reading printed beside them
```

That number is wrong. It describes the page as it was before the notes
existed.

## Why it survived review

`tests/evidence-reliability.test.ts` measured a **real render** — it projected
the article, rendered `ClaimLedgerNote` for every paragraph and counted the
class in the markup. So the suite was right and the script beside it was
wrong, and nothing compared them. Worse, the test's own comment described its
walk as «a floor, because the final synthesis and the evidence map mount the
same note on surfaces this walk does not enter» — but those are *module*
surfaces, and `articleSurfaceReach` is about the article. The comment excused
a gap that was not there and hid the one that was.

## The fix

- `articleReadingsPrinted(pkg, level)` in `src/lib/stated-confidence-reach.ts`:
  counts the article surface using the note's own gate (paragraph block, and
  support naming at least one record), reading through
  `projectArticleSections`, so spoiler visibility is the real projection.
- the report calls it per level instead of passing `0`.
- the test asserts the two implementations agree at all five levels, and its
  walk now renders **every** paragraph rather than only those that already
  cite something — a count of a gate must not assume the gate's answer.

## Verification

After the fix, the report and the render agree:

```
article surface: NONE 3 · MINOR 8 · MAJOR 26 · ENDING 48 · FULL 57
claims published with no reading printed beside them (of 119 citing evidence)
```

119 − 57 = 62 readings printed at FULL, which is exactly what the widened
render walk measures. The 113 total on the page is 62 article notes plus 51 on
module surfaces (story summary and beats, relationship summaries, autopsy,
biblical synthesis).

Mutation: removing the «cites something» gate from the counter turns the
assertion red (`a claim published in the article is counted against the reading
the article prints`); restore is `cmp`-clean and green.

Gates: typecheck 0, lint 0/0 (269 files), style 74 CSS,
`npm test` 175/175 + 267/267, production build compiled.
