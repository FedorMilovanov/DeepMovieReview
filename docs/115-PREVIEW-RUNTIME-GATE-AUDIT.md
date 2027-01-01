> **Архив MOVIE.** Решения и поручения ниже относятся к указанной ревизии. Перепроверь применимость конкретной находки на текущем коде. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# 77 — Preview runtime gate: a preview build freezes the flag into static surfaces

**Arena ref:** `arena/26be2cde-deepmoviereview` · **Date:** 2026-12-08
**Verified on:** integration rehearsal merge `main 6edf0d4a` + candidate `34daf42a` (lab merge, gates green),
and by code identity on candidate `34daf42a` itself (`git diff 34daf42 -- src/app/page.tsx src/data/cover-reel.ts` empty).
**Not** reproduced on main `6edf0d4a` alone (see Boundary).

## Finding (measured, not inferred)

A preview-enabled build served publicly — the exact hazard PR #173 documented and
hardened for `/films` — leaks **draft FilmPackage content on the homepage** of the
integration candidate, while **every existing gate stays green**.

Measured on the assembled tree, `DMR_PREVIEW_CONTENT_ENABLED=true next build` then
`DMR_PREVIEW_CONTENT_ENABLED=false next start`:

- `/` → 200, **visible semantic DOM** carries the draft cover card
  (`Форсаж (2001) — в разработке`, `class="coverReelLink filmRow" data-upcoming="true"`)
  and the **serialized RSC payload** (`self.__next_f.push`) carries
  `slug:"the-fast-and-the-furious"`, `title:"Форсаж"`.
- `/films` → 200, clean (the #173 `force-dynamic` fix holds — positive control).
- `/films/the-fast-and-the-furious`, `/films/pilot-film`, `…/article`, `…/dive` → 404
  (their runtime gate holds; only the requested slug echoes in the router payload).

This violates the standing contract in `AGENTS.md` ("a public prelaunch homepage
must not project fixture/draft FilmPackage content") and the candidate's own
comment in `src/data/cover-reel.ts` ("the public build shows the published card
only", "ci.yml's public smoke forbids that marker on `/`") — true for a
public-*built* artifact, false for a preview-built artifact served publicly.

## Root cause: correct layers, broken composition

| Layer | State | Verdict |
| --- | --- | --- |
| `getCoverReel()` (`src/data/cover-reel.ts`) | filters `status !== "published"` by `isPreviewContentEnabled()` at render | correct per-render gate |
| Next.js static prerender (`/` is `○`) | evaluates the page once at build | correct |
| `isPreviewContentEnabled()` (`src/data/site-config.ts`) | `NODE_ENV !== "production" \|\| env === "true"` — a **runtime** flag (PR #173 doctrine) | correct |
| CI gates | public-build smoke on `/` ✓, preview smoke ✓, #173 runtime-opt-out smoke on `/films` ✓ | all green |

No gate serves a **preview build with runtime opt-out on any route except `/films`**.
The gate value baked at build silently decides what the public sees.

## The measured 2×2 matrix (assembled tree)

| surface | preview build + runtime opt-out | public build + runtime opt-in |
| --- | --- | --- |
| `/` (static ○) | **LEAK** — draft card in DOM+RSC | draft card missing (flag ignored) |
| `/films` (force-dynamic) | clean ✓ | draft rows shown ✓ |
| `/films/<draft>` (dynamic ƒ) | 404 ✓ | 200 draft content ✓ |
| `/films/<draft>/making` (SSG + `dynamicParams=false`) | 404 ✓ | **404** — index can advertise a route the artifact refuses |

Two hypotheses were live before the experiment:

- **H1 — build-time freeze:** static surfaces bake the build flag; the runtime flag
  has no say. Predicts the leak on `/` and *no* draft content on a public build
  even with runtime opt-in.
- **H2 — implicit per-request evaluation:** some serving mechanism re-reads the
  flag; only `/films` needed `force-dynamic`. Predicts a clean `/` under opt-out.

**Discriminating experiment:** the full 2×2 above. H1 is confirmed for `/` (and for
SSG gated routes in the *reverse* direction — see the `…/making` cell); H2 holds
only for genuinely dynamic routes. The film content routes are dynamic **only
because of the spoiler `searchParams`** — their safety is incidental, not designed.

## Fix (verified red → green)

Minimal fix, matching the #173 pattern, in `src/app/page.tsx`:

```ts
// The preview gate is a runtime flag (see #173). Static prerendering would
// freeze the build-time flag into the served HTML/RSC payload; a preview-built
// artifact served with DMR_PREVIEW_CONTENT_ENABLED=false must not project
// draft FilmPackage content onto the public homepage.
export const dynamic = "force-dynamic";
```

Verification (assembled tree, preview build + runtime opt-out):

- **before:** witness `--expect=off` → FAIL, exit 1, names `/` and both markers;
- **after:** witness `--expect=off` → PASS (9 routes), published film page still
  serves published content (positive control), draft routes still 404;
- visibility control: same fixed build with the flag on → witness `--expect=on` → PASS.

Spot render cost (warm local machine, Node 22): `/` TTFB 5 ms (static) → 16.8 ms
(server-rendered). Lighthouse-grade re-measure of `/` belongs to the perf owner;
the correctness side of the trade is what #173 already accepted for `/films`.

## Regression witness shipped with this doc

- `scripts/preview-runtime-gate-audit.mjs` (v2) — inventory-driven audit against
  any running server with **explicit per-route expectations**: 3xx/5xx always FAIL;
  "content" routes require 200 + identity anchor; "absent" routes require the
  semantic not-found (HTTP 404, or the streamed Next.js 200 carrying the canonical
  `404 / Не найдено` boundary) — a bare 200 without the boundary FAILs; absent
  bodies may echo the requested slug (router state) but carry no fixture/draft
  title marker. `--expect=on` is the visibility positive control over every
  fixture/draft route. (v1 skipped non-200 responses entirely — a 500 or redirect
  could pass silently; that defect was owner-caught and fixed before landing.)
- `tests/preview-runtime-gate-audit.test.mjs` — 8 self-test cases including the
  named failure modes (500 → FAIL, redirect → FAIL, soft-404 accepted as absent,
  bare-200 rejected, blind audit fails `--expect=on`).
- `.github/workflows/ci.yml` (in `arena/26be2cde`) — the #173 runtime opt-out step
  runs `--expect=off` over the full inventory; the preview smoke step runs
  `--expect=on`. Real-server validation: on/main PASS, on/merged PASS, off/main
  PASS (healthy), off/merged FAIL naming `/` with both markers.

## Boundary and residual risk

- Measured in a Linux sandbox on Node 22/24 with the runtime-flag mismatch created
  **locally** (build flags vs serve flags). No deployment-level conclusion is drawn
  from this lab mismatch — how any host aliases or serves artifacts is outside this
  evidence; what is established is the artifact's own behavior when the flag differs.
  No browser screenshots were taken — the leak is established in first-order
  HTML/RSC bytes, which is the surface the contract names. iOS/WebKit-specific
  behavior not tested here.
- **Landing status (owner decision 2026-12-08):** the runtime fix stays out of the
  shared tree until an independent witness (SEXTANT) and AEGIS/AXIOM discussion;
  the witness tool itself was corrected first (see below) and lives in
  `arena/26be2cde-deepmoviereview`.
- The reverse-mismatch incoherence (public build + runtime opt-in: `/` frozen off,
  `…/making` frozen 404 while `/films` and draft film routes honor the flag) is
  measured but not fixed; the same principle applies: every preview-gated surface
  must evaluate the gate per request, or the artifact lies about the flag
  differently per route. Recommend the integrator apply the same `force-dynamic`
  treatment to any gated route that can prerender, and keep the witness green.
- On main `6edf0d4a` alone the homepage currently projects only the featured
  *published* film, so the class is latent there; the leak becomes real with the
  candidate's cover-reel homepage. The witness is the guard for both.
