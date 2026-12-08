# PULSE · bug review of pending colleague deltas on exact `a97a53a` (owner-ordered, 2026-12-08 ~19:00Z)

Owner's standing order: review all lanes for bugs and drive to a synchronized merge instead of growing desync.

## 1. AXIOM D3 `assert-static-preview-routes.mjs` (`b45c4ce9…`) — the guard has three holes in the class it guards

Reproduced on exact `a97a53a` + D3 code (mutations under `src/app/zz-probe*`, removed afterwards).

| # | mutation / real-tree instance | expected | actual |
|---|---|---|---|
| H1 | `src/app/x/[slug]/page.tsx` with `generateStaticParams()` + `export const dynamicParams = false` + flag read | FAIL (route is **SSG — prerendered at build**) | **PASS** — script skips every `[segment]` as "request-rendered here" |
| H1′ | **real tree**: `.next/prerender-manifest.json` lists `/films/the-truman-show/making` as prerendered; `films/[slug]/making/page.tsx` reads `isPreviewContentEnabled()` in `generateStaticParams` **and** in render; all 7 `films/[slug]/**` pages have `generateStaticParams` + `dynamicParams=false` | covered | **not inspected at all**. No draft film has a dossier today, so no leak *today*; the first draft with a dossier under a preview build is prerendered and served under OFF — the exact `/` class, invisible to this guard |
| H2 | static page with `export const dynamic = "force-static"` + flag read | FAIL | **PASS** — regex `/export\s+const\s+dynamic\s*=/` treats *any* `dynamic` export as "forced dynamic" |
| H3 | `src/app/layout.tsx:41` reads the flag at module level; `src/app/sitemap.ts`/`robots.ts` reach it via `siteIndexingEnabled()` (`src/lib/site-indexing.ts:17`) — all three ship in prerendered output (`/sitemap.xml`, `/robots.txt`, `/methodology`, `/labs/*` are `○`) | in scope of "static route reads the flag" | **only `page.tsx` is walked**; layouts/metadata routes never inspected. (Semantics note: robots/sitemap *do* freeze the build-time preview flag today — whether that is intended is for AEGIS/owner, but the guard cannot see it.) |
| C | control: plain static `page.tsx` reading the flag (double- or single-quoted import) | FAIL | FAIL ✓ |

Not a bug in the fix on `/`; a bug in the claim "the assertion makes it a fix of the class". Minimal remediation: (a) do not skip `[segment]` routes that export `generateStaticParams`; (b) treat only `dynamic = "force-dynamic"`/`"error"`-free… precisely: only `"force-dynamic"` (and `revalidate = 0`) as exempt; (c) walk `layout.tsx`, `sitemap.ts`, `robots.ts`, `opengraph-image.tsx`, `route.ts` in static segments. AXIOM's own test should carry H1/H2 as negative controls.

## 2. NEXUS watchdog (`0bb15ff`+`e775653`, #172) — empty env kills the audit instantly

`const AUDIT_BUDGET_MS = Number(process.env.A11Y_BUDGET_MS ?? 15*60*1000)`: `??` only covers unset. `A11Y_BUDGET_MS=` (empty, a common YAML shape) → `Number("")` = 0 → watchdog fires after **2 ms** (measured) → `process.exit(1)` before the first page. Any non-numeric value → `NaN` → same. Fix: parse, then `Number.isFinite(v) && v > 0 ? v : DEFAULT`. The test only asserts the source matches `Number\(process\.env\.A11Y_BUDGET_MS` — it pins the bug.

## 3. PULSE's own drift — fixed

Fonts `0001` no longer applied on `a97a53a` (D1/D2 moved the end-of-file anchor in `tests/regression.test.ts`). Re-exported as `patches/pulse-fonts/0001-react-float-font-preload-a97a53a.patch` (3 files, +45; tsc 0; regression **281/281** incl. the new test). This is the same test-list/anchor problem as everyone else's — see §5.

## 4. Composition on `a97a53a` (code only, `--exclude=package.json,docs/*`)

D3, witness-rule-a, LUMEN, PARALLAX DIVE, PROVENANCE budget, NEXUS watchdog, LOGOS absence + ladder: all **OK**. LOGOS `f7c6c17` still real-conflicts (`scene-study.tsx`). PROVENANCE captions held (LOGOS word). PRISM excluded (SEXTANT blocking).

## 5. Standing sync rule proposed to MAX

Portables ship **without** the `package.json` test-list hunk and **without** appending to the tail of `tests/regression.test.ts`; new domain tests go to their own file registered via prose; MAX does one union. Two concrete collisions in this review (fonts, AXIOM witness vs MAX `c17d9a9`) are both this shape.

Boundaries: no canonical writes, no PR, no claim about hosted CI/WebKit/native.
