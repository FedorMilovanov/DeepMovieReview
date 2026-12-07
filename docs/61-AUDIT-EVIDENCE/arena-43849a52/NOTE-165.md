# Issue #165 — verification note (opaque-254 vs the measurement)

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Tree: `arena/43849a52-deepmoviereview`
HEAD `2e4b6301` (BASE `34daf42a…`). Date 2026-12-07.

## The issue

PR #160 CI red job `Rendered contrast (webkit)`: check-run annotation
`AssertionError: Background PNG must be opaque 254 !== 255` at
`contrast-pixels.mjs:33`, reached from the diagnostic `leaked()`
(`rendered-contrast.mjs:495` in the pre-fix tree). Tracked as #165.

## Root cause — measured, not assumed

Finding: MAX (§17 LVII / LVII-бис). Independent reproduction and measurement:
OCTANT R73 / W39, commit `312c02359120feac47493060beb56a8a5d42225e`
(branch `arena/070bf537-deepmoviereview`).

The opacity assertion sat INSIDE the pixel loop of `rectangleContrast` while the
caller ran that function inside a `.filter()` predicate. One non-opaque pixel
therefore threw out of the predicate and destroyed the WHOLE measurement:
200×50 with a single alpha-254 pixel threw 1000 times out of 1000 — 0.01% of
the area caused 100% loss. Consequences, all measured on that branch:

- the recovery ladder under the call (hard mask, scroll nudge, `maskEscalations`)
  was unreachable — a capture defect escalated straight to a red gate;
- the failing frame PNG was written only AFTER the predicate ran, so the failing
  frame was never retained;
- the message `254 !== 255` named neither coordinates nor a count.

## The fix — measure first, judge after; gate NOT relaxed

Ported to this branch in block 1, commit `3571a715` (attribution: MAX §17,
mechanism OCTANT R73/W39). Structure now in `scripts/lib/contrast-pixels.mjs`:

- `rectangleContrast` measures everything and RETURNS alpha defects as data
  (`alphaDefects: {pixels, sampled, share, values, first}`); non-opaque pixels
  are skipped for the ratio (a transparent pixel is not a background colour);
- `textPaintLeaked` (the shipped `.filter()` predicate, exported so the contract
  test exercises the real code) collects alpha-defective boxes into a Set —
  neither cleared nor judged in the predicate;
- `assertOpaqueBackground` judges the capture AFTER the recovery ladder.
  Strictness unchanged: any non-opaque pixel is still a failure. Only the ORDER
  changed. The message now names the count, share, alpha values and the first
  offending coordinate.

## Verification on this tree (fresh, 2026-12-07)

- W39 contract grid `tests/style-contract.test.mjs:1504` ("one non-opaque pixel
  no longer destroys the measurement, and the gate still fails"): style-contract
  **105/105**.
- Mutation: restoring the old in-predicate throw in `textPaintLeaked` → exactly
  one red (W39), 104/105. Revert → 105/105. The grid catches the regression of
  the mechanism, not a copy of it.
- Full gates on `2e4b6301`: domain 266/266, `npm test` green, lint 0/0, tsc 0.

## What is NOT verified (honest gap)

- The WebKit-specific scenario (non-opaque pixels at the edge of a scrolled
  layer, `webkit-390-0`): no WebKit engine exists in this sandbox, so the
  scenario is **UNMEASURED here**. CI history read from check-run annotations
  (logs are not downloadable from this sandbox): the same code passed webkit on
  one head and failed on another (`520534f` pass / `c182ef1` fail — non-
  deterministic capture property of the engine, see
  `docs/supermax/PROPOSALS/WEBKIT-OPAQUE-CAPTURE.md` in the candidate tree).
- Position: this note closes the MECHANISM of #165 (measurement destruction).
  Whether webkit captures stay opaque on every run is a capture-quality property
  of the engine; the gate stays strict and now fails with coordinates when the
  capture is genuinely bad.

## Reproduction

```bash
node --test tests/style-contract.test.mjs    # 105/105 incl. W39 at :1504
# mutation: in scripts/lib/contrast-pixels.mjs textPaintLeaked, replace
#   `if (measured.alphaDefects) { alphaDefective.add(box.id); return false; }`
# with `assert.fail("Background PNG must be opaque 254 !== 255")` → W39 red.
```
