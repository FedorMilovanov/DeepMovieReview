# Every citing region reaches the register (v1)

Status: measured on `arena/b6938c4d-deepmoviereview` @ `f277965`, production
build, scripts disabled unless stated.

The reach fix (`docs/115`) added readings to the places that were silent. The
question this checks is the one underneath it: **is any article region left
citing evidence with nothing to show for it?**

## What the data says

Article blocks that cite evidence, by kind, across the whole registry:

| Kind | Blocks | Evidence ids |
| --- | --- | --- |
| `paragraph` | 62 | 97 |
| `measurement` | 2 | 2 |

`segment` — the only block kind that mounts `ClaimLedgerNote`. So the honest
question is not «does every block print a reading» (two kinds cannot, by
design) but «does every citing region give the reader an address into the
register».

A `measurement` block does: it renders `Как измеряли этот эпизод` with the
episode's own measured figure. A `timeline` item does: `Таймкод и основание`
plus `EvidenceBasisLine` — the record, its material, its window. Ruling
7256944353 asks for an address, not a score, so those surfaces already comply.

## What the page shows

On the rendered reader at FULL, with scripts disabled:

```
regions carrying a citation signal or a reading: 90
  with a reading (.claimLedger)      : 10   (this counts container nodes, not notes)
  with a register address            : 90
  with neither                       :  0
```

And the note placement, counted exactly:

```
[data-reading-block] paragraphs: 83
  .claimLedger as next sibling   : 62   <- every citing paragraph has one
  .claimLedger inside the block  :  0
total .claimLedger on the page   : 113
  on module surfaces             :  51   (story 9, family 8, teaching 8,
                                          craft 8, moral 10, autopsy 1, …)
```

62 + 51 = 113, which is the number `docs/118` records and the number the
`articleReadingsPrinted` counter reports for the article surface (57 at FULL;
the remaining 5 module notes belong to modules whose claims the article
projection does not count). No citing paragraph is left without its reading,
and no region is left without an address.

## The upward disagreements, checked on the page

The three rows where the derived reading is higher than the stored grade were
the reason the autopsy grade was made invisible in `docs/115`. Confirmed on the
rendered page: the autopsy module's only grade word is «низкая», its own
reading; the stored `HIGH` is not printed anywhere. Ledger distribution at
FULL: **77 LOW, 35 MEDIUM, 1 unrecorded** = 113, matching the audit.

## Spoiler monotonicity

Ids per level: `none=50 · minor=98 · major=190 · ending=322 · full=346`.
Two ids disappear between levels and both are placeholders replaced by real
content, not lost text:

- `comparison-locked-title` (major) → `truman-comparison` (ending): the
  «open the comparison with ending spoilers» prompt is replaced by the matrix.
- `article-reveal-title` (full) → `article-verdict`: the «continue reading?»
  prompt is replaced by the closing verdict.

Nothing a reader can read is dropped as the level rises.
