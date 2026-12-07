# Import-boundary gap: routes reached into raw sources — root-caused, fixed, pinned

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Tree: BASE `34daf42a…` + block-6 commits.
Date 2026-12-07. Class: contract-without-gate (same class as GAUGE §AN4 — here the
AGENTS.md boundary existed but NOTHING enforced it).

## The contract (AGENTS.md, non-negotiable boundary)

> Application routes and projections read film data only through
> `src/data/film-registry.ts`. … Do not import either raw source from routes or
> presentation components; application reads go through `src/data/film-registry.ts`.

## What the sweep found (FACT)

Contract-coverage mapping of every AGENTS.md boundary (see block log) showed the
import boundary was the single mechanical contract with **no gate at all** (no
lint rule, no test). Empirical import graph at `4a19277b`:

| Importer | Spec | In bounds? |
|---|---|---|
| `src/app/sitemap.ts` | `@/data/films/production-dossiers` | **NO** |
| `src/app/films/[slug]/page.tsx` | same | **NO** |
| `src/app/films/[slug]/making/page.tsx` | same | **NO** |
| `src/components/film-article/film-article-reading.tsx` | same | **NO** |
| `src/data/*` (film-registry ×7, article-measurements, investigation-registry, scene-studies, films/the-truman-show-session) | raw modules | yes — data layer |
| `src/lib/*` | none | clean |

All four out-of-bound importers are Server Components/pages already coupled to
the registry (same module graph — zero bundle weight change). Root cause:
`getProductionDossier` convenience imports from release v1, never pinned.

## Fix (import paths only; behavior identical)

1. `src/data/film-registry.ts` re-exports `getProductionDossier` (it already
   imported it internally for `resolveArticleContextSources`/
   `resolveProductionClaims`) — the sanctioned door now exists on the canonical
   read surface.
2. The four importers read through `@/data/film-registry`.

## Pin (mutation-proven)

New domain grid `tests/regression.test.ts` — "routes and presentation read film
data only through the registry, never raw sources":

- scans `src/app/**` + `src/components/**` import statements; any
  `data/film-fixtures` or `data/films/*` specifier is a violation;
- asserts the registry exposes `getProductionDossier` (a wall without a door
  would be useless).

Mutation: restoring the pre-fix direct import in `sitemap.ts` → exactly 1 red
(266/267). Fixed state → **267/267**. (Process note: the first mutation revert
used `git checkout --` on an UNCOMMITTED fix, which restored HEAD and briefly
re-introduced the violation — re-applied via exact replacement. Lesson: on
uncommitted work, revert mutations by inverse edit, never by checkout.)

## Gates on the delivered tree

tsc 0 · lint 0/0 · `npm test` 176/176 contracts + **267/267 domain** · clean
`next build` 0.

## Behavioral verification (addendum, same day)

The "pixels cannot change" line above was an ARGUMENT; this is the MEASUREMENT.
Fresh `next start` on the clean build of this tree (import paths only):

- `study-evidence.mjs` `REEL_FLAVOR=public` → **30/0** (captures home/film-entry/
  study, scrolled-header full-bleed both widths, РЕД.49 six-lenses board,
  РЕД.56 reel honesty);
- `homepage-audit.mjs` → **42/42**;
- the four changed surfaces: `/films/the-truman-show` 200, `…/making` 200,
  `…/article` 308 (intended redirect, decision D7), `sitemap.xml` 200 with 0
  `<loc>` — the deploy-gate contract for a build without `DMR_SITE_URL`
  (empty urlset + robots Disallow), by design.

**Infrastructure incident recorded so it is not misattributed later.** The FIRST
smoke run showed 5 visual failures (homepage overflow, header gaps, lenses
board). Cause: a zombie `next start` from the previous block still owned port
3219; the new server died `EADDRINUSE` and the old process served a `.next` I
had rebuilt underneath it. After killing the zombie and binding cleanly:
30/0 and 42/42. Same class as the recorded `:3212` zombie trap — the diagnosis
was made by checking the server log and port ownership BEFORE touching product.

## Contract-coverage map (rest of the boundaries)

All other mechanical AGENTS.md boundaries verified gated: film-registry read
surface, film-package-integrity publish gate (incl. `participantCharacterIds`
referential rules, `film-package-integrity.ts:672-677`), edition state machine,
research tier, summarySupport, masterSegmentation, researchRole, spoiler
monotonicity (spoiler-contract + domain), profile/interpretive support split,
semantic not-found (public smoke + browser audits), npm policy
(`ci.yml:56` Verify npm policy), single capability state machine (block-3 grid
+ dataset-writer scan: only the provider writes the capability datasets).
Editorial principles (Depiction≠Endorsement etc.) and motion-ownership are not
mechanical — recorded as accepted non-gated.
