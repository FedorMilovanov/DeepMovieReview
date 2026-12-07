# The two red checks on PR #160, diagnosed (v1)

Status: diagnosis only. **No product code changed for this** — one red is an
environmental invariant, the other a macOS-only surface. Recorded on
`arena/b6938c4d-deepmoviereview`.

`gh pr checks 160` at run `47696132753`: 30 green, 2 red.

| Check | Failing step | Annotation |
| --- | --- | --- |
| Rendered contrast (webkit) | step 7, «Assess configured contrast states» | `Background PNG must be opaque 254 !== 255` at `scripts/lib/contrast-pixels.mjs:33` via `leaked()` |
| Native iOS Safari | step 9, «installed iPhone Simulator» | no readable annotation; macOS-only surface |

## Rendered contrast (webkit) — already diagnosed, and it is not the product

`docs/supermax/PROPOSALS/WEBKIT-OPAQUE-CAPTURE.md` (author: the accessibility
vertical, with OCTANT) records this exactly: the same assert, the same line,
reproduced on `c9d651b` and again on `adb9b1d`, while `git diff e240f95 adb9b1d
-- scripts src` is **empty**. A red that moves with nothing but documentation is
an unstable capture path, not a regression.

The proposal's reasoning is right: a box whose capture came back at alpha 254 is
a *fact about the capture*, and `leaked()` asks a diagnostic question («did the
screenshot keep the glyphs?»).

**Correction to the proposal's status.** It is no longer only a proposal. The
accessibility vertical shipped it as commit `3571a715` — «fix(contrast): measure
first, judge opacity after capture» — on `arena/43849a52`, ported from OCTANT
R73 `312c0235`. I checked that it does **not** weaken the invariant:

- `rectangleContrast` now returns `alphaDefects` (count, share, distinct alpha
  values, first coordinate) instead of throwing inside a `.filter()` predicate.
- `assertOpaqueBackground()` still fails on **any** non-opaque pixel, with the
  255 requirement intact: the test asserts `assert.throws(…, /254|of 10000/)`.
- The judge moved *after* the recovery ladder and after the failing frame is
  written, so `maskEscalations` is reachable and a compositor artefact the ladder
  can fix is actually fixed. That is the one behaviour change, and it is the
  bug: R73 measured 1 defect pixel in 10 000 destroying 100 % of the measurement.

So the mechanism is fixed. `34daf42a` (the #160 head) does **not** contain
`3571a715`, which is why the check is still red there — the fix exists and is not
in the candidate.

What remains unknown, and stays with the accessibility vertical: whether WebKit's
alpha-254 capture is a transient compositor artefact the ladder can now clear. I
cannot answer it — no WebKit engine, downloads closed. What I can say precisely:
before `3571a715` the check could only fail; after it, it can recover OR fail
with coordinates.

Chromium and Firefox already pass on this tree, so the merge adds exactly one
inherited red, and it is this one.

## What this sandbox can and cannot add

Local measurement is possible in chromium only (no webkit engine; downloads are
closed). Run on this head:

```
A11Y_BROWSERS=chromium CHROME_BIN=… node scripts/accessibility-audit.mjs
-> 10 failures, every one of two classes:
   · locator.focus / locator.evaluate: element.checkVisibility is not a function
   · "no runtime errors" -> ["Unexpected token '{' …"]  (dead hydration)
```

Both are the Chrome-92 harness limit proven in `docs/120`; neither is a rendered
range below a threshold, and **the opacity assertion is not reached at all** on
this engine (`"must be opaque"` appears 0 times in `a11y-report/summary.json`).
So the webkit red cannot be reproduced or refuted here. Verdict: **UNKNOWN
locally, diagnosed upstream**.

## Native iOS Safari — same boundary

A failure inside «installed iPhone Simulator» needs macOS and Xcode; this
sandbox has neither, and earlier rounds already recorded `spawnSync xcrun
ETIMEDOUT` on the corresponding Windows/macOS job. **UNKNOWN locally.** Not
reproducible, not refutable, nothing to change on that basis.

## Net

Neither red is attributable to this branch or to #160's code by any evidence
available here. One is a documented unstable capture in WebKit (owner:
accessibility vertical), the other is macOS-only. Both stay open and named, which
is the state the matrix already requires.

## Cross-branch overlap: measured, not assumed

Before calling these changes portable I checked them against every active
`arena/*` branch, using each branch's **own** merge-base (`pr/160` when it
contains the candidate, otherwise `main`) — comparing a `main`-based branch to
`pr/160` shows the whole evidence mechanism as deletions and says nothing.

What actually matters is whether the mechanism my fixes build on is the same
code in both lines. It is, byte for byte:

| File | `pr/160` vs `arena/13dcd5c0` |
| --- | --- |
| `src/components/claim-ledger-note.tsx` | identical |
| `src/lib/evidence-reliability.ts` | identical |
| `src/lib/stated-confidence-reach.ts` | identical |
| `src/components/film-modules/module-components.tsx` | identical |
| `src/components/film-modules/film-module-renderer.tsx` | identical |
| `src/components/film-article/article-view.tsx` | identical |
| `scripts/evidence-confidence-report.mjs` | identical |

So the notes, the derived reading and the silent-kind derivation are one
mechanism in two places, not two forks — which is why the reach fix, the
counting fix and the silent-kind fix apply to either line unchanged.

The single file that differs, `src/lib/film-investigation.ts`, differs for an
unrelated reason: `arena/13dcd5c0` replaces the private
`INVESTIGATION_SPOILER_LABELS_RU` table with the shared `SPOILER_LEVEL_NAMES`
so `/dive` names the five levels the way the article that links to it does. My
change in that file is three `withSpoilerQuery` calls on other lines. They
compose; neither reverts the other.

Real textual overlap that is not semantic: `package.json` (dependency pins and
the test list) and `tests/regression.test.ts` (one pin each). Both are additive
and resolve by keeping both sides.
