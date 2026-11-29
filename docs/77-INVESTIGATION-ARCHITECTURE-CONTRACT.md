# 77 — Investigation Architecture Contract (Wave 1: SIRIUS & Unified Engine Model)

**Owner role:** MOVIE ARCHITECT MAX (`arena/065423c6-deepmoviereview`)  
**Peer alignment:** MOVIE SUPER MAX (`arena/d6989fbe-deepmoviereview`), MOVIE ENGINEERING MAX (`arena/b698036e-deepmoviereview`)  
**Status:** Wave 1 data, projection, integrity and local-state contract implemented and verified (`175/175` domain tests pass).

---

## 1. Reproducible Canonical Inventory (No Discrepancies)

Run at any commit with `node scripts/canonical-inventory.mjs` (or `--json`).  
Values verified directly against `src/data/film-registry.ts` (post `assertValidFilmRegistry`):

| Film package | Status / Edition | Scenes | Evidence | Modules | Characters / Relationships / Autopsies | Comparison (BATTLE) | Article | Production dossier (`/making`) | Investigation |
|---|---|---|---|---|---|---|---|---|---|
| `the-truman-show` | `published` / `LOCKED` | **21** (`VERIFIED`: `NONE:6`, `MINOR:6`, `MAJOR:7`, `ENDING:2`; `1` scene with 6 `lensReadings`: `truman-sc-day-10909`) | **53** (`NONE:7`, `MINOR:13`, `MAJOR:21`, `ENDING:11`, `FULL:1`; basis: `seen:30`, `subtitle:22`, `pending:1`) | **16** (14 kinds) | 6 chars (4 with illustrations), 3 relationships (**12/12** events with `dimensions`), 1 autopsy (**4/4** anchors with `point`) | `truman-comparison` (`ENDING`, 3 sides, 4 historical sources) | 10 sections, 128 blocks, 40 timeline items (**17** stills), **13** illustrations, 3 duels, 4 measurements + 1 table | 12 sections, **108** sources (`PRIMARY:17`, `SECONDARY:47`, `TERTIARY:44`), **117** claims (`CONFIRMED:96`, `DISPUTED:13`, `UNVERIFIED:8`) | `truman-investigation` — Act 1: `01 / SIRIUS` (`NONE`, 7 evidence, 6 lenses, 3 visuals, 3 production claims, 1 aggregate measurement) |
| `the-fast-and-the-furious` | `draft` / `TARGET_ONLY` (`SECONDARY_SOURCES`) | **14** (`DRAFT`: `NONE:3`, `MINOR:5`, `MAJOR:4`, `ENDING:2`) | **32** (`NONE:10`, `MINOR:9`, `MAJOR:8`, `ENDING:5`) | **16** (14 kinds) | 5 chars, 3 relationships (**13/13** events with `dimensions`), 1 autopsy (**3/3** anchors with `point`) | none | none | none | extensible with zero film-specific hardcoding (proven in `tests/investigation-contract.test.ts`) |
| `pilot-film` | `fixture` | 0 | 6 | 14 (14 kinds) | 2 chars, 1 rel (4 events), 1 autopsy (2 anchors) | none | none | none | optional |
| `second-fixture` | `fixture` | 0 | 0 | 3 | 0 | none | none | none | optional |

**Global asset registries:** `articleIllustrations = 13`, `trumanArticleStills = 17`, `trumanMasterMeasurements = { totals: 1, windows: 4, holds: 6, silences: 6 }`.

**Why earlier counts drifted (now closed):**
- Evidence was previously miscounted as `47` or `73` because regex counts over `evidence-migration.ts` / `canonical-evidence.ts` included `inheritedFrom` / `refusedAncestor` IDs; runtime `package.evidence.length` is **53**.
- Scenes were miscounted as `36` when regex-scanning raw files; runtime `package.scenes.length` is **21** `VERIFIED`.
- Production sources were miscounted as `98` from pre-RC1 docs; after `docs/76` RC1 recheck (`+10` primary/secondary sources), runtime `dossier.sources.length` is **108**.

---

## 2. Single-Engine Alignment: `FilmInvestigation` ↔ `FilmQuestEngine`

There is **no parallel engine** and **no second content database**:

- **Data & Server Boundary (owned by ARCHITECT MAX):** `FilmPackage.investigation?: FilmInvestigation` in `src/lib/film-package.ts` + `src/lib/film-investigation.ts` + `src/lib/film-investigation-integrity.ts` + `src/lib/investigation-state.ts`.
- **Product / Art & Orchestration UI (owned by SUPER MAX & ENGINEERING MAX):** `FilmQuestEngine` / `/films/[slug]/dive` consumes **only** `ProjectedFilmInvestigation` computed server-side by `projectFilmInvestigation(filmPackage, spoilerLevel, options)`.
- **Zero duplication:** Every scene, lens reading (`scene.lensReadings`), evidence record + verification `basis`, analytical module, film still (Decision #43), original illustration, master measurement and production dossier claim is referenced by stable ID.

### What already exists in code vs. what is new / planned

| Analytical capability | Existing canonical data / component | Wave 1 status (`SIRIUS`) | Wave 2+ roadmap |
|---|---|---|---|
| 1. Six analytical lenses of one scene | `FilmSceneRecord.lensReadings` (`truman-sc-day-10909` already has all 6 lenses!) | **Wired live** into `ProjectedInvestigationAct.lensReadings` via `lensSceneId` | Add `lensReadings` to selected Wave 2 scenes where verified |
| 2. Fact / Report / Hypothesis & verification limits | `EvidenceRecord.basis` + `evidence-review.ts` | **Wired live** via `EvidenceTriangulationMechanic` + `ProjectedEvidenceCard.basis` | Reused across films (tested on Film 002) |
| 3. Measured editing & film form | `the-truman-show-master-windows.ts` + `CraftModule` (`detail`, `pressureAssessments`) | Aggregate `totals:master` wired safely into Act 1 (`NONE`) | Wave 2 `craft-telemetry` mechanic on `MINOR`/`MAJOR` windows/holds/silences |
| 4. Knowledge Fog (hero / director / viewer) | `DecisionModule.facts` (`4` `DecisionKnowledgeState` values) | Model already validated in `FilmPackage` | Wave 2 `knowledge-fog` mechanic over `DecisionModule` |
| 5. Relationship Observatory (Before → After) | `RelationshipModule.events[].dimensions` (12/12 Truman, 13/13 Fast & Furious) + `/labs/relationship-observatory` | Model already validated in `FilmPackage` | Wave 2 `relationship-observatory` mechanic over `RelationshipModule` |
| 6. Decision Chamber (freedom / pressure / options / cost) | `DecisionModule` (`options`, `pressures`, `dutiesOrGoods`, `editorialJudgment`) | Model already validated in `FilmPackage` | Combined with Knowledge Fog in Wave 2 |
| 7. BATTLE (Truman × Havel × Christof) | `FilmComparison` + `FilmComparisonView` (`src/components/film-comparison.tsx`) | `comparisonId` already validated by `film-investigation-integrity.ts` | Wave 2/3 `battle-arena` mechanic over `FilmComparison` |
| 8. Narrative Permission (Depiction ≠ Endorsement) | `PermissionModule` + `/labs/narrative-permission` | Model already validated in `FilmPackage` | Wave 2 `narrative-permission` mechanic over `PermissionModule` |
| 9. Production dossier links (`/making`) | `ProductionDossier` (108 sources, 117 claims) | **Wired live** via `productionContext` (rejects `UNVERIFIED` & `TERTIARY`-only claims) | Expand per act with explicit `spoilerLevel` ceilings |
| 10. Biblical & moral synthesis | `MoralAnalysisModule`, `BiblicalSynthesisModule`, `FinalSynthesisModule` | Models already validated in `FilmPackage` | Wave 3 `moral-synthesis` act preserving theological depth |

---

## 3. Handoff Interface for ENGINEERING MAX

### Server Component (`/films/[slug]/dive/page.tsx`)

```ts
import { requireFilmPackageBySlug } from "@/data/film-registry";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { illustrationView } from "@/data/film-illustrations";
import { describeTrumanMeasurement, trumanMeasurementMetadata } from "@/data/films/the-truman-show-master-windows";
import { filmStillsServable } from "@/data/site-config";
import { projectFilmInvestigation } from "@/lib/film-investigation";
import { parseSpoilerLevel } from "@/lib/spoilers";

const spoilerLevel = parseSpoilerLevel(query.spoilers);
const investigation = projectFilmInvestigation(filmPackage, spoilerLevel, {
  requestedActSlug: query.act,
  stills: filmStillsServable(),
  productionDossier: getProductionDossier(filmPackage.film.slug),
  resolveMeasurementMetadata:
    filmPackage.film.slug === "the-truman-show" ? trumanMeasurementMetadata : undefined,
  resolveMeasurementView:
    filmPackage.film.slug === "the-truman-show" ? describeTrumanMeasurement : undefined,
  resolveIllustrationView: illustrationView,
});
```

### Mandatory UI & Security Guarantees (Verified by `tests/investigation-contract.test.ts`)

1. **Zero spoiler leakage:** Locked acts reach the client only as `LockedInvestigationActTeaser` (`id`, `slug`, `order`, `code`, `requiredSpoilerLevel`, `unlockHref`) — never titles, questions, hypotheses, evidence or twists.
2. **Direct links (`?act=<slug>`):** If `requestedActStatus === "locked"`, render a local consent gate using `lockedRequest.unlockHref` while keeping `activeActSlug` on the highest accessible act.
3. **Decision #43 stills boundary:** When `stillsEnabled === false`, `timeline-still` visuals have `available: false` and `withheldReason: "stills-disabled"` with **zero image URLs or hashes** in serialized props; render the text timecode and evidence card instead.
4. **Local-only state (`src/lib/investigation-state.ts`):**
   - Persist via `loadInvestigationState(window.localStorage, filmSlug)` / `saveInvestigationState(...)` under `dmr:investigation:v1:<filmSlug>`.
   - **Never** send notes or answers to the server or put them in URL query params (URL carries only `act` and `spoilers` via `withInvestigationQuery`).
   - Always render session progress through `projectSessionStateForSpoilerLevel(state, investigation.spoilerLevel, investigation.visibleActs)` so navigating Back or lowering `?spoilers=` hides higher-level notes without destroying them.
5. **No quiz/agreement scoring:** `InvestigationHypothesis` intentionally has no `isCorrect` field; show `whatItAssumes`, `whatWouldChallengeIt`, `counterpoints`, and before→after hypothesis evolution grounded in evidence.

---

## 4. Cross-Review Findings on Current PR #153 (`max/152-truman-reading @ d14a00e`)

Concrete defects observed in `PR #153` that adopting this contract resolves cleanly:

1. **Film-slug hardcoding & thin evidence slice (`src/lib/dive-opening.ts:5-33`):**
   - `getDiveOpening` rejects every slug except `"the-truman-show"` (line 6) and extracts only 7 raw `.observation` strings across 3 rooms (lines 7–32), discarding `sceneId`, `timestampSeconds`, `basis` (verification limits), `lensReadings`, visuals and `/making` links.
   - **Fix:** Replace `dive-opening.ts` calls with `projectFilmInvestigation(...)`.
2. **State wipe on spoiler upgrade (`src/components/film-article/dive-experience.tsx:21-23, 47-51`):**
   - `discoveries` lives only in React `useState` (line 23). When `finishSirius` navigates via `router.push(journeyHref + "?spoilers=minor")` (line 50), client state resets and line 22 auto-selects `"fear"`, erasing the reader's `SIRIUS` discovery.
   - **Fix:** Persist act progress via `src/lib/investigation-state.ts` before navigating via `withInvestigationQuery(...)`.
3. **Hardcoded Truman branches inside shared article component (`src/components/film-article/article-view.tsx:198, 377-402, 419-425, 470`):**
   - `article-view.tsx` hardcodes `filmSlug === "the-truman-show"`, `trumanStillPlacement` (16 block IDs), `truman-article-method-3`/`4`, and renders a second standalone `DiveEntry` modal alongside the header link to `/dive`.
   - **Fix:** Gate the `/dive` entry from `Boolean(filmPackage.investigation)` and use `ProjectedFilmInvestigation.contextNavigation` / `articleLinks` for bidirectional navigation without duplicating a second SIRIUS modal.
4. **Unconnected 6-lens & production assets:**
   - `truman-sc-day-10909.lensReadings` (6 lenses) and `trumanArticleStills.light` are completely unused in PR #153's DIVE even though both are already validated at `NONE`.
   - **Fix:** Both are now projected natively inside `truman-act-sirius`.
