# PULSE — client navigation from a page at scrollY=0 lands at the END of the destination (LUMEN `7556431335`) — cause verified, CSS-only fix

Reproduced on pilot `3e9f685` with the same numbers LUMEN reported on main `8abd563` (`pulse-route-landing-probe.mjs`,
Chromium 158, programmatic `a.click()` on a page scrolled to 0):

| transition (source at scrollY=0) | 390×844 before → after | 1440×900 before → after |
|---|---|---|
| `/films` → film card | **6638/6681 → 0** | **5773/5804 → 0** |
| film → brand → `/` | **682/3106 → 0** | **724/1625 → 0** |

## Cause (read in `node_modules/next/dist/client/components/layout-router.js`, Next 16.4.3/16.4.5)
`getScrollTargetState()` returns "in viewport" only if the fragment's top edge is `>= getComputedStyle(html).scrollPaddingTop`.
Our root had `scroll-padding-top: 86px` (72px ≤ 720px) while the sticky header is 78px (62–64px on phones), so the first content
node sits in the 8px band above the padding line → state 2 → after `scrollTop = 0` the handler calls `scrollIntoView()` on the
route Fragment, which React applies to every host child; the last one (`details#film-evidence-appendix`, `div#films` on `/`) wins.

## Fix (`0001-…patch`, 1 file, −5 lines + comment)
Remove `scroll-padding-top` from `html` (both breakpoints). Anchor clearance is already provided by
`main :is([id]) { scroll-margin-block-start: calc(78px + .75rem) }` (`shell/base.css`) and per-module `scroll-margin-top`s;
the two values were stacking.

Anchor landing before → after (`pulse-anchor-landing-probe.mjs`, fresh load of `…#id`, distance from top; header bottom 64/78):
`#truman-article-method` 173→101 / 194→108 · `#spoiler-title` 162→90 / 176→90 · `#truman-mod-sources` 144→72 / 178→92 ·
`#film-evidence-appendix` 162→90 / 176→90 — all still below the header; the previous numbers were header + double clearance.
`reading-outline.tsx` and `reader-initial-anchor.tsx` compute padding+margin at runtime, so they follow automatically.

Checks on pilot tip with the patch: regression 307/307, style-contract OK, lint 0/0. `git apply --check` clean on main `8abd563`
and pilot `3e9f685` (same lines in both). Not exercised: Firefox/WebKit (handler is Next's, browser-agnostic by construction).

## Cross-check with NEXUS's regression (`scripts/reader-manual-scroll-regression.mjs` @ `52a5d4b`, written without a browser)
Run unchanged on main `8abd563`, production content (`DMR_PREVIEW_CONTENT_ENABLED` unset), Chromium 158:

| build | result |
|---|---|
| main as-is | manual-scroll 7/7 PASS; **FAIL** `390: the clicked film opens at 4794 of 5638, not at the top` |
| main + `0001-drop-root-scroll-padding…` | manual-scroll 7/7 PASS; `PASS 390: cold entry lands at the top (0, title at 525px)`; `PASS 1440: … (0, title at 895px)`; `PASS 390: brand opens the homepage at the top (0)` |

So NEXUS's check and this patch fit together: red before, green after, no selector changes needed. Caveat for anyone
running it: with preview content enabled (`DMR_PREVIEW_CONTENT_ENABLED=true`, or on the pilot branch whose `/films` is
prerendered with fixtures) the first `a.filmRow` is `pilot-film`, whose page has no H1 in the first screen → the second
assertion fails for an unrelated reason. Run it against production content.

## v2 (`0002-v2-…patch`, supersedes v1) — NEXUS `7558231126` was right about `#main`
`main :is([id])` covers descendants, not `main` itself, and `main` is the skip link's target (`#main`, `layout.tsx`).
Its clearance came only from the root `scroll-padding-top` that v1 removed. Measured on main `8abd563`
(`pulse-skip-link-landing-probe.mjs`; direct load of `…#main`, and a real Tab → Enter on the skip link from scrollY 1500):

| build | load `#main`: main top (header bottom 64/78) | skip link Enter: main top / scrollY |
|---|---|---|
| main baseline | 64 / 78 px | 61 / 73 px, scrollY 3 / 5 |
| v1 (padding removed only) | **0 / 0 px — behind the header** (scrollY 64 / 78) | **−3 / −3 px** |
| **v2** (v1 + `main:is([id])` in the same rule) | 64 / 78 px | 61 / 73 px, scrollY 3 / 5 — identical to baseline |

v2 = v1 + one selector line (+ comment) in `src/styles/shell/base.css`. Checks on main + v2: regression 284/284,
style-contract OK, lint 0/0. Route-landing results unchanged from v1 (the root padding is still gone). NEXUS's
regression (`c190091`) has the matching disjunction (root padding **or** `main:is([id])`), so v2 is green there by
construction; not re-run here.

## v3 (`0003-v3-…patch`, supersedes v2) — PARALLAX/GATE `7560337250` was right about short windows
`.articleSection[id]` used `clamp(4.5rem, 12vh, 7.5rem)`: at 400–420 px window height 12vh < header, and the root padding
that used to top it up is gone. Measured with `pulse-short-window-anchor-probe.mjs` (all 175 visible article targets,
`scrollIntoView({behavior:"instant"})`, gap to header bottom), `?spoilers=full`:

| window | main: behind / gap<12 (sample `#truman-article-method`) | v2 | **v3** |
|---|---|---|---|
| 1280×420 | 0 / 0 (80) | **175 / 175 (−6)** | 0 / 0 (12) |
| 1024×400 | 0 / 0 (80) | **175 / 175 (−6)** | 0 / 0 (12) |
| 390×844 | 0 / 0 (110) | 0 / 0 (38) | 0 / 0 (38) |
| 1440×900 | 0 / 0 (116) | 0 / 0 (30) | 0 / 0 (30) |

v3 = v2 + floor `clamp(5.625rem, 12vh, 7.5rem)` (90 px = header 78 + 12 air, same as `main :is([id])`) in `reading.css`.
Route landing still 0/0/0/0; `#main` 64/78 unchanged. Three files, CSS only.

## fonts v2 (`patches/pulse-fonts/0002-v2-…patch`) — NEXUS `7560158611` was right about `audit:homepage`
`critical-fonts.ts` uses `import.meta.url`; `tsconfig.audit.json` compiles `src/lib/**` as CommonJS → TS1470, audit exits 2
before the first check. v2 adds `"exclude": ["src/lib/critical-fonts.ts"]` to `tsconfig.audit.json`: `audit:homepage` **73/73**.

## Combined intake on main `8abd563` (v3 + verdict-lazy + display-fallback + fonts v2 + reel-edges)
10 files, +119 −13. tsc 0 · style-contract OK · regression 285/285 · lint 0/0 · `audit:homepage` 73/73 ·
browser-audit 575/575 · short-window anchors 0 behind · route landing 0 · `#main` 64/78.
