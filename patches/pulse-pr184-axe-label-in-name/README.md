# PULSE · PR #184 (`0011ff00`) — why the `Accessibility axe (three engines)` job is red, and the one-line fix

Reproduced the CI gate locally on `0011ff00` (same env as CI: indexing + preview flags, `npm run test:a11y`,
Chromium 158; Firefox/WebKit are not installed in this sandbox, so only the chromium third ran).

**Before:** 21 of 21 chromium scans FAIL, all with the same violation on every page/state:
`label-content-name-mismatch` → `.brand` — “Text inside the element is not included in the accessible name”.

**Cause** (isolated with `scripts/pulse-brand-label-in-name-probe.mjs`, axe-core 4.14 run in-page with DOM mutations):

| variant | result |
|---|---|
| as shipped | violation |
| re-order / rewrite `aria-label` | violation |
| subtitle moved out of the SVG | violation |
| **remove `<title>MOVIE</title>` from the wordmark SVG** | **pass** |
| `aria-label` = exact `textContent` | pass (shows the mechanism) |

The wordmark SVG is `aria-hidden` but carries `<title>{SITE_NAME}</title>`. axe counts `<title>` as *visible* text, so
the link's text becomes `MOVIE` + `КИНО · ЧЕЛОВЕК · ИСТИНА` glued together (`textContent` = `MOVIEКИНО · …`), which is
not a substring of the label `MOVIE КИНО · ЧЕЛОВЕК · ИСТИНА — на главную`. The `<title>` adds nothing for AT (hidden subtree),
so dropping it loses no accessible information. Patch: `0001-drop-wordmark-svg-title-pr184-0011ff00.patch` (1 file, −2 +3 comment).

**After:** chromium 21/21 PASS (`a11y-after.txt`); tsc 0, lint 0/0, `tests/brand-name.test.mjs` 1/1.
One scan once reported `target-size` on a `summary` under the sticky header at 390/ENDING/appendix-open; it did not
reproduce in two further runs (0/2) — flake note, not a fix.

**Pre-existing on `0011ff00`, independent of this patch (will hit `app-shell` / `npm test`):** regression 282/284 —
`#184 the page survives paper, anchors and the sticky header` (“the brand has a visible wordmark”: regex still expects
`className="brandText"`) and `#276 revoking ambient media detaches the emblem source` (expects the old emblem-video detach
routine). Both are old-header contracts; the owner asked for these to be replaced with new-intent checks, not disabled.

**Hover behaviour measured** (`scripts/pulse-brand-hover-probe.mjs`, 1440): brand box 227×56; hover starts 32 animations,
all `opacity`/`transform` (one `fill`), 0 remaining 600 ms after leave; **0 brand media requests** (old MP4 gone).

## v2 — `0002-v2-…patch` (supersedes 0001 for intake; 0001 remains as the minimal axe fix)

Took the other two pre-existing CI reds on `0011ff00` as well, so #184 can go green in `app-shell` too:

1. **`npm test` died at step 0**: `scripts/style-contract.mjs` → `header.css: do not resolve cascade conflicts by force` —
   the V7 reduced-motion / forced-colors block has 5 `!important`, budget for `shell/` is 0. Rewritten with selectors of the
   same specificity as the `[data-active]` rules (`.movieBrandMark[data-active] :is(…)`), placed later in the file.
   Verified in Chromium with the attribute forced on under `reducedMotion: reduce` and `forcedColors: active`:
   animations 0, record/lens/warm/exposure opacity 0, letter transform none, tag transition none, fills `CanvasText` — identical to `!important`.
2. **regression 282/284** — the two old-header contracts replaced with new-intent checks, not disabled:
   - `the page survives paper, anchors and the sticky header`: name = `${SITE_NAME} ${SITE_SUBTITLE}…`, lockup `aria-hidden`,
     visible `<text>` is `SITE_SUBTITLE`, **no `<title>` in the hidden SVGs**, wordmark `display:block` with ≥100 px at every breakpoint,
     no `display:none` on `.movieWordmark/.movieTag/.movieBrandMark`.
   - `the brand mark downloads nothing and moves only with ambient-media permission` (replaces the emblem-video detach test):
     no `<video>/<img>/.mp4/url(/…)` in header or mark, `brandMotionAllowed = hydrated && ambientMedia`, both props passed,
     loop never starts without permission, `cancelAnimationFrame` on cleanup, reduced-motion rule present.
   - Negative controls: `<title>` back → red; `.movieWordmark{display:none}` at 320 → red; `<video>` in the mark → red.

**Result on `0011ff00` + v2:** style-contract OK · regression **284/284** · tsc 0 · lint 0/0 · `npm test` 222/224 — the two
remaining are environment-only and fail identically on `main 8abd563` in this sandbox (`spawnSync ffmpeg ENOENT`; Node 22 vs CI Node 24 for
the minimatch probe). Chromium axe 21/21 as in 0001. 3 files: `movie-brand-mark.tsx`, `shell/header.css`, `tests/regression.test.ts`.
