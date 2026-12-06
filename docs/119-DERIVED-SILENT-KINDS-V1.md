# The silent-view list stopped being a default (v1)

Status: implemented and verified on `arena/b6938c4d-deepmoviereview`.

## The defect

`moduleKindsWithoutPrintedConfidence = new Set(["permission", "autopsy"])` was
a hand-written answer to a question the tree can answer: *which views never
print the stated grade stored beside the claim?*

The file already said why that is dangerous:

> A hard-coded set is right until a surface changes […] a stale list makes the
> report claim 37 grades reach a reader who meets none. The merge would be
> green and the number wrong, which is worse than a failing test.

`silentModuleKindsFrom(viewSources)` was added to answer it from the views, and
the report was switched over. But the hard-coded set survived as the **default
parameter** of `statedConfidenceReach` and
`overstatementsAreHiddenFromReaders` — so any caller that omitted the argument
compiled, passed, and got the stale answer. The test suite did exactly that in
five places.

## The fix

- The parameter is **required**. Omitting it is now a type error, not a quiet
  fallback: `tsc` reported exactly the six stale call sites.
- The old constant is replaced by `documentedSilentModuleKinds`, a plain
  `readonly string[]` describing today's views for the reader of the file, and
  documented as not being an input.
- `viewSourcesByKind` is hoisted to module scope in the test so the two tests
  that need it share one implementation, and `ALL_MODULE_KINDS` is read from
  `filmPackages` rather than typed — the mechanical `XModuleView` name does not
  hold for every kind (`moral-analysis`, `sources-method`).

## Verification

- `grep -rn moduleKindsWithoutPrintedConfidence` → empty.
- Every call site passes a derived `silentKinds` (`grep` shows none that omit
  it).
- Mutation: making `AutopsyModuleView` print `confidenceLabels[module.confidence]`
  turns the suite red with «seven claims state a grade no view prints:
  permission 6, autopsy 1» — the count moves the moment a surface does, which
  is the property the merge of the two competing designs needs.

Gates: typecheck 0, lint 0/0 (269 files), style 74 CSS,
`npm test` 175/175 + 267/267, production build compiled,
`npm run audit:evidence` unchanged on the published film.
