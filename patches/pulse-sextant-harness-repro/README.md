# PULSE · W12 — SEXTANT harness reproducibility on main `3fe10a7` (owner task #152 #7599716404, PULSE lane)

Scope per mandate: reproducibility of the historical SEXTANT harness (#7302150440, #7302325406) on the permitted
Node/Chromium; contrast / CLS / hydration and test **sensitivity** only; no repeat of the W11 robots matrix.

## Environment (actual, not claimed)
- Harness: `docs/supermax/ACCEPTANCE/SEXTANT/harness/` from `origin/arena/f9156b61-deepmoviereview` @ `b6c6764`, **unmodified**.
- Node **v22.22.3** (sandbox has no Node 24 — deviation stated), Chromium **158.0.8127.0** (`/tmp/chromium`; SEXTANT used 153).
- Harness expects `/tmp/arena-browser/node_modules/{playwright,@sparticuz/chromium,axe-core,pngjs}`. Provided as symlinks to the
  repo's `playwright-core`, `axe-core`, `pngjs` and a 2-line `@sparticuz/chromium` shim returning `/tmp/chromium`
  (`sparticuz-shim-index.js`). This is the only adaptation; harness source untouched.
- App: `next build` of exact `3fe10a7` (BUILD_ID `3iDUMt8yEbzE2nlvZEbBV200`, idx=on prev=off), `next start` :4200.
  Positive control: same SHA + `patches/pulse-fonts/0002-v2` (React Float font preload), BUILD_ID `9amR7ZE8_ufyV5mxWF70F0`, :4201.
- Negative control for contrast/axe: static page with one `#444`-on-`#111` paragraph served on :4299.

## Results

### 1. `accept.mjs` (screen/reduced/nojs × desktop/mobile × home/film/study) — REPRODUCES, 18 runs exit 0
| surface | contrast checked D/M | fail | axe | reduced running/stuck | overflowX |
|---|---|---|---|---|---|
| home | 78 / 77 | 0 / 0 | 0 | 0 / 0 | false |
| film | 72 / 67 | 0 / 0 | 0 | 0 / 0 | false |
| study | 22 / 21 | 0 / 0 | 0 | 0 / 0 | false |

Counts line up with SEXTANT's historic ones (home 0/82·0/77, film 0/72·0/68, study 0/22·0/21) → same inspector, same surfaces.
**Sensitivity:** negative control → `contrast-fail=1`, axe `color-contrast` (serious) on both viewports. The inspector is live.
Quirk: `focus-invisible=30` on the 1-link control page — the Tab walk counts stops past the last target as invisible; on real
routes (6–24 targets) it reports 0. Not a product issue, a harness artifact when targets < maxtab.

### 2. `loadcls.mjs` (N12 study CLS) — REPRODUCES **and finding 16 is still OPEN on main**
| build | study/kitchen @390 (3 reps) | @1440 | home @390 / @1440 | preload links |
|---|---|---|---|---|
| main `3fe10a7` | **0.175 / 0.241 / 0.241** | 0.003–0.004 | 0 / 0.0001 | 0 |
| main + `pulse-fonts/0002-v2` | **0 / 0 / 0** | 0 / 0 / 0 | 0 / 0 | 6 |

Shift source on main: `section.studyShell / div.studyPorthole / nav.spoilerControl` at 230–380 ms (font swap, 6 hashed woff2,
no preload) — identical attribution to SEXTANT's RED.70 analysis. SEXTANT measured 0.16–0.18 on candidate `44c8a52`; main today
is 0.175–0.241, i.e. above the 0.1 field target on this route. **This is #168 territory**: the preload patch (already in
`patches/pulse-fonts/0002-v2`, applies clean on `3fe10a7`) takes it to 0 in Chromium; the WebKit `load` question from #168
remains the only blocker and still needs the CI diagnostic run requested in #7597446175.

Article `?spoilers=full`: 0.005–0.049 @390, 0.015–0.030 @1440 (`header.sectionShell`) — under target, noted for SCANNER.

### 3. `backnav.mjs` (finding 12, Back → film@FULL) — REPRODUCES, finding 12 CLOSED on main
Historic: Back→film@FULL CLS **0.4113**, reload at deep scroll **0.4719**. Main `3fe10a7` @1440:
A4 BACK → film FULL `cls=0.0009 scrollY=1800` restored; B3 reload at `scrollY=47282` `cls=0.0009`; B5 BACK after home
`scrollY=47282` restored, quality `Lite` persisted through reload/navigation; console/http errors: 0.
Harness quirk: A3 "reader FULL" did not navigate (reader link selector finds nothing on current markup; URL stays the film
page) — step is a no-op on main, not a failure. SCANNER should use the current reader route if that step matters.

### 4. `hydratedlift.mjs` (N15 hydration lift) — REPRODUCES; one lift present, not user-visible
| route | docH blocked → js | removed block |
|---|---|---|
| home | 3950 → 3950 (Δ0) | header `details.siteMenuFallback` ↔ `readingOutlineSlot`, same 44 px slot |
| study | 3834 → 3834 (Δ0) | same header swap |
| film NONE | **5902 → 5638 (Δ −264 @390; −356 @1440)** | in-article `nav.sectionShell` (outline + «Читать всё, включая финал») removed after hydration; 636 elements below lift by 264 px |

Follow-up (`liftcls.mjs`, own probe): JS chunks delayed 3 s, page pre-scrolled to y=1200 before hydration →
CLS 0.017 @390 / 0.030 @1440, no `nav.sectionShell` entry: Chromium scroll anchoring absorbs the removal, the reader does not
see a jump. Status: lift exists in the DOM, **not a layout-shift defect** under Chromium; unknown in WebKit (NOT VERIFIED).

## Status
- VERIFIED: harness runs unmodified on Node 22 + Chromium 158 with the dependency shim; contrast/axe inspector sensitive
  (negative control fires); CLS probe sensitive (0.24 → 0 with a known fix); back/forward finding 12 closed on main.
- OPEN on main: **study CLS 0.175–0.241 @390** (SEXTANT finding 16 / #168).
- NOT VERIFIED: Node 24, Firefox/WebKit, real devices, 12 other routes of the 15-route matrix (SCANNER lane), print/forced modes.

## V3 handoff to MAX (measured conclusions + mandatory conditions — PULSE does not apply V3)
Measured (W11, `patches/pulse-platform-2/`): static `/` + header-only robots = 742 RPS / p50 23.3 ms / cold 34.8 ms vs
216 / 89.7 / 188 on main; robots follows runtime in all 8 build×serve cells in both directions; drafts in HTML 0/8.
Conditions before any integration:
1. `assert-static-indexing-routes.mjs` must accept "route covered by proxy matcher" as a legal shape AND strip comments
   before matching (`assert-static-preview-routes.mjs` has the same comment-match defect). No gate weakened: both guards
   keep failing for a static route with neither own `robots` nor proxy coverage.
2. Layout `robots: undefined` removes today's blanket noindex fallback for routes without own `robots` (404, labs):
   either widen the proxy matcher to every HTML route (exclude `/_next/*`, `/api/*`, static files) or keep per-route `robots`
   there. Decision = MAX.
3. Preview privacy stays as is: drafts only via `/api/preview-cover-reel` (request-time, runtime `prev` flag); static `/`
   HTML must keep 0 draft markers in the 8-cell matrix — rerun the matrix on the integrated commit, not on the experiment.
4. `X-Robots-Tag` must be set on **every** response of `/` including `HEAD` and 304; verify after integration with the matrix.
5. robots.txt / sitemap remain `force-dynamic` (already request-time) — untouched.

Files: `loadcls-main.txt`, `loadcls-fonts.txt`, `backnav-main.txt`, `hydratedlift-main.txt`, `accept-main-summary.json`,
`accept-negctl-summary.json`, `sparticuz-shim-index.js`, `lift264.mjs`, `liftcls.mjs`.
