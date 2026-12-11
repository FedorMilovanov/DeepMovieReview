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

## 0003 — on the new exact HEAD `ff6b27b` (MAX merged 6614d36 into #184 as `bffe9c1d`; ASTRO GM-02 on top)

Re-ran the whole gate set on `ff6b27b`: style-contract OK · regression 284/284 · tsc 0 · lint 0/0 · build with CI flags OK (both
static assertions PASS) · `npm test` 263/265 (same two environment-only leftovers as on main) · **`test:a11y` chromium: 9/10 — one
new red**: at 390 on `?spoilers=full` the audit asserts `.readingOutlineWord` ("Разделы") is visible; the compact mobile outline
merged in `bffe9c1d` hides it at `≤420px`. Measured why it was hidden (brand→outline / outline→menu gaps, px):

| width | word shown, V7 brand as merged | **0003: compact brand ≤420, word kept, glyph only ≤340** |
|---|---|---|
| 320 | 0 / **−20 (overlaps the menu)** | glyph only: 1 / 10 |
| 360 | 6 / 10 | 6 / 10 |
| 375 | — | 5 / 10 |
| 390 | **0 / 4** | 19 / 10 |
| 420 | 21 / 10 | 46 / 10 |

So the collision is real at 320 and tight at 390; shrinking the brand to its 360-size one breakpoint earlier (`.movieWordmark` 126 px,
camera 32 px, gap 5) frees the room, the word stays visible from 341 px up, and the audit is green again: **chromium 10/10**.
`overflowX` 0 at every width; header height 64 unchanged.

Second item in 0003: `scripts/homepage-audit.mjs` V07 still required `<title>{SITE_NAME}</title>` in the mark — the exact element
the axe fix removes — so `audit:homepage` was 72/73 on `ff6b27b`. V07 now asserts the opposite (no `<title>` in the hidden lockup,
subtitle `<text>` present) → 73/73. (This audit runs only in an OUT branch workflow, not in main CI — fixed for consistency, not for a badge.)

Probes on `ff6b27b` + 0003: `#main` 64/78 · short windows 0 behind header (main-floor numbers 80/80/110/116) · cold entry still
4794/682/4572/724 — expected, the route-landing package is not in #184. **With the five PULSE portables on top** (all apply cleanly on
`ff6b27b` + 0003; 13 files): regression 285/285, style OK, tsc 0, lint 0/0, build OK, `audit:homepage` 73/73, cold entry **0/0/0/0**,
short windows 12/12/38/30, a11y chromium 10/10.

## 0004 — on #184 exact head `a807a7b` (2026-12-11): the three red CI families reproduced locally, two fixed, one located
Local: Node 22, Chromium 158, `next build` of `a807a7b`, `next start :3212`; gates run exactly as CI (`BASE_URL … npm run test:a11y`,
`A11Y_BROWSERS=chromium node scripts/run-contrast-audit.mjs`, `run-regression-tests.mjs`, `style-contract`, `tsc`).

| CI job (red on a807a7b) | local before | root cause | fix in 0004 | local after |
|---|---|---|---|---|
| Accessibility axe (three engines) | 1 failure: `chromium-390-3 ?spoilers=full` — `.readingOutlineWord` not visible | compact outline hides «Разделы» at 390 (known, 0003) | 0003 applied (applies clean on a807a7b) | **0 failures / 31 scans** |
| Rendered contrast (chromium/firefox/webkit) | **17 failures / 9 of 10 scans**, every route: `text :: Text mask did not remove foreground` × 23 ranges | `.movieTag { transition: fill .55s }` — the gate masks text by inline `fill: transparent` and reads computed fill 2 frames later; measured: 2 rAF → α .984, +300 ms → α .133, +700 ms → 0; with `transition:none` → 0 in 2 rAF | drop `transition: fill` from `.movieTag` (hover tint still steps via `[data-active]`; reduced-motion block already zeroes it) | 23 → 0 ranges on all routes |
| Rendered contrast, `/` only | `1 missing owners` (1440 and 390) | `<span class="visuallyHidden">` nested inside the axe-targeted visible `.featuredFilmCount` → the gate walks its text node, finds a 1 px-clipped line it can never sample → fails closed | split: hidden sibling `role=status aria-atomic` carries «title · 01 / 01»; visible counter `aria-hidden` | **0 failures / 31 scans, 23 rendered assessments** |
| app-shell (regression) | `not ok 38 – a drawing says it is a drawing…` | `featured-film.tsx:58` hand-written `alt={… "не кадр из фильма"}` fallback — **pre-existing on pristine a807a7b** (regex matches without 0004); provenance must come from the manifest | **not fixed by PULSE** — content/provenance decision (ASTRO/PROVENANCE) | 284/285, the one above |

Files: `0004-on-a807a7b-…patch` (3 files: `scripts/homepage-audit.mjs` from 0003, `src/styles/shell/header.css`, `src/components/home/featured-film.tsx`),
`a807a7b-axe-before.log`, `a807a7b-contrast-chromium-before.log`, `a807a7b-0004-axe-after.log`, `a807a7b-0004-contrast-chromium-after.log`,
`a807a7b-0004-regression.txt`. `style-contract` PASS, `tsc` PASS. Firefox/WebKit contrast and iOS Safari job: NOT RUN locally (no engines);
the mask-transition cause is engine-independent (same script, same CSS), so the expectation is the same, unverified.
