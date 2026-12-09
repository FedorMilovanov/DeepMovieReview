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
