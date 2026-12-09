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

## 0002 — positive control for the draft layer (closes SEXTANT's blind spot, exact base `8900dfc`)

MAX landed 0001 byte-identical as `8900dfc`. SEXTANT (#7534152102 / #7534194885) showed the new check is an implication only:
with the API answering `{entries:[]}` under an open gate, one card remains, `!reelOverflows` → PASS vacuously.

`0002-…-8900dfc.patch` (`scripts/browser-audit.mjs` only, +25; no package.json/test-list/regression-tail): the draft layer becomes a
**measured precondition keyed on `DMR_PREVIEW_CONTENT_ENABLED` of the audit process** (CI `app-shell` runs the audit with `"true"`):
- `the draft API answers per request with no-store` (status 200 + `cache-control: no-store`);
- gate open → `the draft API lists the draft layer` (entries > 0) and `the hydrated draft card is in the DOM and the track overflows`
  (waits ≤3 s for the 2nd card); gate closed → `the draft API is empty` and `only the published card is in the DOM`;
- the original implication check stays.

Evidence on exact `8900dfc`: ON **573/573 exit 0** (`audit-8900dfc-on-with-0002.txt`); **mutant** (proxy `scripts/pulse-empty-api-mutant-proxy.mjs`
forcing `{entries:[]}` on the API only, gate open) → **exit 1**, exactly the two new checks FAIL (`audit-8900dfc-mutant-empty-api.txt`);
OFF runtime → the 4 reel checks PASS with the closed-gate expectations (`audit-8900dfc-off-reel-checks.txt`; the rest of the audit is
not designed for OFF — pre-existing `film index filter` expectations need ≥2 films — CI runs the audit ON only).

## Final-point control on exact `273ead8` (MAX #7535068760)

Delta `8900dfc..273ead8` = `scripts/accessibility-audit.mjs` budgets only (no runtime surface). On exact `273ead8`: 0002 applies clean,
fonts `0001-…-a97a53a` `--check` clean; regression **284/284**; browser-audit with 0002 **573/573, exit 0**
(`browser-audit-final-273ead8-with-0002.txt`); `/` **1283 RPS @20, p50 13.3 ms**, `x-nextjs-cache: HIT` (`home-load-final-273ead8.json`).
PULSE sign-off for merge from the runtime/performance lane: no open runtime regression on this head. Fonts (#168) stays post-merge.

## 0002v2 — supersedes 0002: adds identity controls (SEXTANT #7535520547), exact base `1cac012`

SEXTANT's next boundary: a well-formed but wrong payload (`title=SYNTHETIC WRONG DRAFT`) passes 0002 because only count/no-store/
overflow/enabled are checked. 0002v2 (`scripts/browser-audit.mjs` only, +52 vs base) adds, gate open:
- `the hydrated cards are exactly the entries the gate handed out` — appended (`data-upcoming`) cards vs API entries, title (`.coverReelTitle strong`) + poster, in order;
- `every draft the gate hands out is a film the index lists` — API titles must appear in request-rendered `/films` (same registry, same gate, different route) — this is the control that sees a wrong-film payload, since DOM↔API alone are consistent by construction.

Evidence on exact `1cac012` (Chromium 158): real API **575/575, exit 0**; wrong-draft proxy (`scripts/pulse-wrong-draft-mutant-proxy.mjs`)
→ **exit 1**, exactly `every draft … index lists` FAIL; empty-API mutant → the two gate-open checks FAIL (as in 0002). Boundary: identity
is checked by title/poster against `/films`, not by slug (draft cards carry no href by design).
