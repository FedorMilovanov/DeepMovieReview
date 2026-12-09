# PULSE — all five portables applied together on main `8abd563`: one intake, no conflicts

Order (also the recommended intake order), all `git apply` clean, no overlapping hunks:
1. `patches/pulse-route-scroll-landing/0002-v2-…patch` — client navigation lands at the top; `#main` keeps clearance
2. `patches/pulse-verdict-optics-lazy/0001-…patch` — three.js only when the verdict mounts (film page JS 2170 → 520 KB)
3. `patches/pulse-display-fallback/0001-…patch` — Oswald metric fallback (CLS film@1440 → 0)
4. `patches/pulse-fonts/0001-react-float-font-preload-main-c54249a5.patch` — font preload via React float
5. `patches/pulse-reel-edges/0002v2-…patch` — browser-audit checks for the reel draft layer (audit-only)

Combined diff: 8 files, +111 −10 (`layout.tsx`, `final-synthesis-view.tsx`, `primitives.css`, `base.css`, `tokens.css`,
`entry-plate.css`, `browser-audit.mjs`, `regression.test.ts`) + new `verdict-core-lazy.tsx`.

Checks on the combined tree: tsc 0 · style-contract OK · regression **285/285** · lint 0/0 ·
browser-audit **575/575** (server and audit both with `DMR_PREVIEW_CONTENT_ENABLED=true`; with production content the
audit's own film-index-filter checks need >1 film — pre-existing expectation, not a patch effect) ·
route landing `/films`→film and brand→`/` = **0** on 390/1440 · `#main` 64/78 px (= baseline) · NEXUS
`reader-manual-scroll-regression` all PASS · JS: `/` 483 KB, film 520 KB, article full 2172 KB.
