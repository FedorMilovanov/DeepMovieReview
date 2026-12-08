# SEXTANT · PRISM d48 profiler: independent synthetic controls

## Scope

Exact `d48e8e35d70245b78acb977d47d1ddce95ed231d` archive, Node 24.23.0, diagnostic `docs/61-AUDIT-EVIDENCE/arena-43849a52/tools/inspect-anomaly-frame.mjs`; relative to `c92f48d541ecab016960cd206ac09bdb4d819f2d` the delta is evidence/tooling, not a product `src` or `scripts` change. This profiler is **not the product gate**, and the supplied synthetic tests are not actual WebKit. [Exact tool, helper, fixture, raw CLI output and comparison](../baseline/prism-d48-profiler/); [independent control](../harness/probes/prism-d48-profiler-controls.mjs). Run with exact archive's npm dependencies installed: `REPO_ROOT=/path/to/d48 OUTPUT_DIR=/tmp/profiler-controls node harness/probes/prism-d48-profiler-controls.mjs` from this acceptance directory.

Fixture is 8×6, RGB 20 everywhere, alpha 253 at (7,0), 254 at (2,1), 128 at (7,5), opaque elsewhere. The reference is the actual d48 `rectangleContrast`; compare alpha counts/coordinates only, not contrast or identical full gate semantics.

| CLI case | profiler: exit, samples, defective | actual helper reference | interpretation |
|---|---|---|---|
| full image | 1, 48, 3 | 48, 3 | agrees on all alpha defects |
| integer `(0,1,1,1)` | 0, 1, 0 | 1, 0 | agrees |
| integer `(2,1,1,1)` | 1, 1, 1 | 1, 1 | agrees |
| `(-1,1,2,1)` | 1, 2, 1 (alpha 253 at x −1) | 1, 0 | negative x aliases the previous row's last pixel; helper clamps |
| `(1.5,1,1,1)` | 1, 1, 1 (alpha **20**) | 2, 1 (alpha 254) | fractional offset reads an RGB channel; helper floor/ceil samples two pixels |
| outside `(20,1,2,1)` or zero width | 0, 0, 0, `pass` | 0, 0 | empty sample presented as strict opacity PASS |
| malformed `bad,1,2,1` | 0, 0, 0, `pass` | not compared | invalid input appears as PASS |
| bare `--rect` | 1, 48, 3 | not compared | silently falls back to full image; exit 1 here only because full image has defects |

Bounds/number/arity validation and an explicit nonempty sample check would prevent misleading box diagnostics; handle rounding/clipping deliberately and document intended semantics. The negative-x and fractional claims do not apply to full-frame invocation or ordinary valid integer internal boxes in these controls. `rectangleContrast` itself can return zero sampled pixels: do not equate a raw helper result with the enclosing product audit's validity checks. A full-frame opacity scan is **not equivalent** to the actual gate's sampled contrast rectangles: alpha defects outside those boxes may be irrelevant to that gate. Neither making the profiler stricter nor interpreting it as a gate is proposed here.

## Witness and limits

Three exact committed Chromium witness PNGs all SHA256 `eaa3018dd1440ee8546eb8a1861e72bf67221695e77d10638a78ffdeda1d8ee2`; each independently profiled 390×900, 351,000 samples and zero alpha defects. Identical bytes/file presence do not independently establish when captures occurred or solve the WebKit failure. Author audit log reports 31 axe scans and 23 separate rendered assessments with 0 failures; that is an author's Chromium report, not a fresh independent complete run. The large actual #160 failing WebKit artifact has not been retrieved or profiled, and no product/native acceptance, relaxation, CI rerun, merge or deploy follows from these controls.
