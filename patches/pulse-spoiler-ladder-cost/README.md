# PULSE · spoiler ladder = dynamic SSR per view (cost), plus two corrections to my own earlier numbers

`main` c54249a5, production build, preview ON. `scripts/pulse-route-cost-ladder.mjs` (cold, 15 warm sequential, 4 s @20 concurrent;
`ladder-main-c54249a5.jsonl`).

## 1. Cost of the spoiler ladder
`src/app/films/[slug]/page.tsx` reads `searchParams` (the spoiler level lives in the URL), so **every film view is a dynamic
render with `Cache-Control: private, no-cache, no-store`** — also the bare `/films/the-truman-show` with no query.

| route | raw HTML | 1-conn warm TTFB | RPS @20 | p50 @20 |
|---|---|---|---|---|
| `/` (static, `x-nextjs-cache: HIT`) | 38 KB | 2.7 ms | 564* | 32 ms |
| `/films/the-truman-show` (= none) | 236 KB | 21–35 ms | 47–50 | 400–420 ms |
| `?spoilers=minor` | 539 KB | 47 ms | 29 | 785 ms |
| `?spoilers=major` | 1 177 KB | 84 ms | 14 | 1.5 s |
| **`?spoilers=full`** | **2 276 KB** (293 KB gzip) | **161 ms** | **10** | **3.0 s** |
| `/article?spoilers=full` | 2 276 KB | 180 ms | 8 | 3.4 s (p95 4.9 s) |
| `/session?spoilers=minor` | 69 KB | 11 ms | 124 | 159 ms |
| `/films/the-truman-show/study/kitchen` (+`?spoilers=major`) | 23 / 79 KB | 10–14 ms | ~100 | 180–200 ms |
| `/films` (dynamic) | 25 KB | 6.3 ms | 201 | 97 ms |
| `/making` (static HIT, but 782 KB) | 782 KB | 28 ms | 53 | 387 ms |

\* `/` measured 1298 RPS earlier on an idle box; this run shared CPU with a Chromium install — relative order is what matters.

Reading: render cost scales with the level (~20 ms → 160 ms per request single-threaded); at 20 concurrent the `full` reader
page serves ~10 req/s per instance and p50 3 s. `/making` shows bytes alone also cost (static, yet 53 RPS at 782 KB).
This is architecture (level in query → uncacheable), not a bug; the decision (path-based levels / `"use cache"` keyed by level /
accepting it) is MAX's / owner's. Numbers only.

## 2. Correction: `/study/kitchen` rows in `pulse-films-index-hydration-shift/README.md` were 404 pages
The study route is `/films/the-truman-show/study/kitchen`; `/study/kitchen` returns 404, so those two rows measured the not-found
page's H1. Real study route, with a real monospace fallback present (see 3): **0.0013 @390 (gate), 0.0033 (`?spoilers=major`)**.

## 3. Correction: the sandbox fontconfig had **no monospace face at all**
`monospace`, `ui-monospace`, `serif`, `sans-serif` all resolved to Open Sans (canvas width identical, 187 px). Any shift whose
source is the `--font-meta` (JetBrains Mono) stack was therefore overstated in my earlier 390 numbers. After adding DejaVu Sans Mono
(0.602 em, like Menlo / Courier New / Droid Sans Mono; JetBrains Mono is 0.6 em) and aliasing the generics (`cls-src-with-monospace-fallback.json`):

| route @390 | earlier (no mono) | with mono |
|---|---|---|
| study gate / `?spoilers=major` | 0.119 / 0.17–0.23 (breadcrumbs wrapped 37→15 px) | **0.0013 / 0.0033** |
| `/session`, `/dive` | 0.0142 / 0.0165 | **0.0014 / 0** |
| film page | 0.005–0.017 | 0.013 / 0.039 (articleHeader; Inter/serif swap — unchanged class) |
| `/films` (hydration unmount) | 0.0369 | **0.0427** (stands; not font-related) |
| film page @1440 (entry plate, Oswald vs sans) | 0.030 | **0.030** (stands; sans fallbacks were real) |

What stands: entry-plate finding + patch (`pulse-display-fallback`), `/films` hydration shift, `/` = 0. What I withdraw: the
session/dive/study 390 numbers as product findings — they were the sandbox's missing monospace font.
