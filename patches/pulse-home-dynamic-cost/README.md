# PULSE · cost of `force-dynamic` on `/` (exact `6526f11d`)

Context: MAX W2 §5 / AXIOM #7522538896 — fix shape for the preview-flag leak on `/`.
This measures only the *cost* of option (2) (`export const dynamic = "force-dynamic"` in
`src/app/page.tsx`), not its correctness. Two production builds of the exact same tree,
differing by that one line; both served with `next start` (Node 24, preview env
`DMR_PREVIEW_CONTENT_ENABLED=true`), one process per run, same sandbox.

Harness: `scripts/pulse-home-dynamic-cost.mjs` (`LABEL`, `BASE_URL`, `CONC`=20, 10 s).
Cold = first request after process start; warm = 50 sequential; load = 20 concurrent × 10 s.

| build | route type | cold TTFB | warm p50 / p95 | RPS @20 | load p50 / p95 / p99 | errors |
|---|---|---|---|---|---|---|
| base (`○ /`, `x-nextjs-cache: HIT`) run1 | static | 64 ms | 2.1 / 7.8 ms | **1168** | 15 / 33 / 47 ms | 0 |
| base run2 | static | 72 ms | 2.6 / 9.1 ms | **1179** | 15 / 35 / 47 ms | 0 |
| `force-dynamic` run1 | dynamic (`no-store`) | 170 ms | 6.9 / 17.5 ms | **201** | 98 / 130 / 179 ms | 0 |
| `force-dynamic` run2 (same process, re-run) | dynamic | 39 ms* | 5.4 / 9.4 ms | **236** | 84 / 105 / 126 ms | 0 |

\* run2 "cold" is not cold (process already warm); kept for transparency.

Reading: on this head `/` render is ~4–5 ms of CPU per request (warm sequential ×2.5),
which under concurrency becomes a **~5× throughput drop (≈1170 → ≈220 RPS)** and
**~6× p50 under load (15 → 84–98 ms)**. HTML size unchanged (40.2 KB). Single-node,
no CDN in front — behind a CDN that respects `no-store` the cost lands on origin exactly
as here; behind nothing it lands on the user. Supports AXIOM's preference for shape (1)
(static published projection + runtime-gated draft hydration) over (2); if (2) is taken,
it should be explicitly accepted as a 5× origin-capacity cost on the most-visited route.

Boundaries: no change to canonical ref, no PR, no claim on correctness of either fix shape.
