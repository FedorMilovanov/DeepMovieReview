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

The proposal's own reasoning is right and I did not touch it: a box whose
background capture came back at alpha 254 is a *fact about the capture*, and
`leaked()` is a diagnostic that asks «did the screenshot keep the glyphs?». None
of the three proposed fixes is a correctness change to the product, and option 3
(composite over a known background) *does* weaken the invariant, which is why it
needs the owner's decision. It belongs to the accessibility vertical and stays
open — I am not the authorized writer for that invariant.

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
