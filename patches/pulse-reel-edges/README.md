# PULSE · cover-reel nav edges after hydration (shape-(1) regression) — portable vs exact `97607fa`

**Defect** (SEXTANT #7532251178, reproduced here 2/2 viewports, `reel-probe-before-fix.jsonl`): with runtime preview ON the
draft card is appended after hydration via `/api/preview-cover-reel`; the track overflows (390: 346/639, 1440: 1279/1376) but
«Следующая обложка» stays `disabled` because `updateEdges()` only runs on mount/resize/scroll (`useEffect(..., [updateEdges])`,
`updateEdges` is a stable `useCallback([])`). A synthetic `resize` enables it — so it is edge state, not content.

**Fix** (`src/components/home/cover-reel.tsx`): recompute edges when the card list length changes **and** via a `ResizeObserver`
on the track (fonts/images/orientation can change overflow without a window resize). No markup/CSS/behaviour change otherwise.

**Gate** (`scripts/browser-audit.mjs`, 1 new check in the existing Save-Data/full-data block): "home cover reel: next arrow is
enabled once the hydrated track overflows". **Red on unfixed component** (measured: FAIL with check added, component unchanged),
**green with fix**: browser-audit **570/570**, exit 0.

**Also measured on exact `97607fa`** (PULSE lane, promised to MAX):
- `/` under shape (1): `x-nextjs-cache: HIT`, **1278 RPS @20, p50 13.4 ms** (`home-load-shape1-97607fa.json`) ≈ bare static base
  (1170) — shape (1) costs nothing on `/`; the new per-request path is `/api/preview-cover-reel`: **971 RPS @20, p50 17.7 ms**,
  `cache-control: no-store` (`api-load-97607fa.json`). Compare shape (2) measured earlier: 169–236 RPS.
- Save-Data with the **hydrated draft card present**: 0 `.mp4` requests, no `<video src>` on either card (390/1440) — the single
  ambient owner from 0001 covers the runtime-appended layer. Default profile loads draft video only when in view (390: 2, 1440: 3).
- browser-audit on bare `97607fa`: 569/569.

Patch: 2 files, +20/−4 (component) and +11 (audit). No `package.json`/test-list hunk, no regression.test.ts tail append.
`tsc` 0, eslint 0, regression 284/284.
