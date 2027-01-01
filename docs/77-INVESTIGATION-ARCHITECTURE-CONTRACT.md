> **Архив MOVIE.** Сохраняем устройство исследования и проверенные приёмы. Состав команд, названия версий и назначение исполнителей устарели. Проверяй показ, статью и прежнее исследование отдельно. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# 77 — Investigation Architecture Contract (Wave 1–3: Full 6-Act Engine, Zero-Hardcode Registry & Multi-Film Proof)

**Owner role:** MOVIE ARCHITECT MAX (`arena/065423c6-deepmoviereview`)  
**Peer alignment:** MOVIE SUPER MAX (`arena/d6989fbe-deepmoviereview`), MOVIE ENGINEERING MAX (`arena/b698036e-deepmoviereview`)  
**Status:** Wave 1 (`01 / SIRIUS`), Wave 2 (all 6 canonical acts & mechanics) and Wave 3 (zero-hardcode `investigation-registry.ts` server facade, bidirectional `projectFilmInvestigationEntry` / `sectionAnchors`, 4-act 6-lens scene depth across Truman Acts 01–04, and canonical draft Film 002 `theFastAndTheFuriousInvestigation`) implemented and verified (`179/179` domain tests pass; 0-conflict dry-run merge with `PR #153 @ d14a00e` and `ENGINEERING MAX @ 0b22524`).

---

## 1. Reproducible Canonical Inventory (No Discrepancies)

Run at any commit with `node scripts/canonical-inventory.mjs` (or `--json`).  
Values verified directly against `src/data/film-registry.ts` (post `assertValidFilmRegistry`):

| Film package | Status / Edition | Scenes | Evidence | Modules | Characters / Relationships / Autopsies | Comparison (BATTLE) | Article | Production dossier (`/making`) | Investigation |
|---|---|---|---|---|---|---|---|---|---|
| `the-truman-show` | `published` / `LOCKED` | **21** (`VERIFIED`: `NONE:6`, `MINOR:6`, `MAJOR:7`, `ENDING:2`; **4** scenes with 6 `lensReadings`: `day-10909`, `paranoia`, `mococoa`, `final-act`) | **53** (`NONE:7`, `MINOR:13`, `MAJOR:21`, `ENDING:11`, `FULL:1`; basis: `seen:30`, `subtitle:22`, `pending:1`) | **16** (14 kinds) | 6 chars (4 with illustrations), 3 relationships (**12/12** events with `dimensions`), 1 autopsy (**4/4** anchors with `point`) | `truman-comparison` (`ENDING`, 3 sides, 4 historical sources) | 10 sections, 128 blocks, 40 timeline items (**17** stills), **13** illustrations, 3 duels, 4 measurements + 1 table | 12 sections, **108** sources (`PRIMARY:17`, `SECONDARY:47`, `TERTIARY:44`), **117** claims (`CONFIRMED:96`, `DISPUTED:13`, `UNVERIFIED:8`) | `truman-investigation` — **6 acts** covering `NONE`, `MINOR`, `MAJOR`, `ENDING` (×2), `FULL` across all 6 analytical mechanics |
| `the-fast-and-the-furious` | `draft` / `TARGET_ONLY` (`SECONDARY_SOURCES`) | **14** (`DRAFT`: `NONE:3`, `MINOR:5`, `MAJOR:4`, `ENDING:2`) | **32** (`NONE:10`, `MINOR:9`, `MAJOR:8`, `ENDING:5`) | **16** (14 kinds) | 5 chars, 3 relationships (**13/13** events with `dimensions`), 1 autopsy (**3/3** anchors with `point`) | none | none | none | `ff-investigation` — **4 draft acts** (`01 / HEIST` `NONE`, `02 / TRUST` `MAJOR`, `03 / KEYS` `ENDING`, `04 / TABLE` `FULL`), preview-only (`status: "draft"`) |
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

### What already exists in code vs. what is wired in Wave 1 & Wave 2

| Analytical capability | Existing canonical data / component | Wave 1 (`SIRIUS`) | Wave 2 (Full 6-Act Engine) |
|---|---|---|---|
| 1. Six analytical lenses of one scene | `FilmSceneRecord.lensReadings` (`truman-sc-day-10909` has all 6 lenses) | **Wired live** into Act 01 (`lensSceneId`) | Preserved intact; extensible to any scene with verified `lensReadings` |
| 2. Fact / Report / Hypothesis & verification limits | `EvidenceRecord.basis` + `evidence-review.ts` | **Wired live** via `EvidenceTriangulationMechanic` | Reused across films (tested on Film 002) |
| 3. Measured editing & film form | `the-truman-show-master-windows.ts` + `CraftModule` (`detail`, `pressureAssessments`) | Aggregate `totals:master` wired at `NONE` | **Wired live** in Act 02 (`02 / FORM & FEAR`, `MINOR`, `craft-telemetry`: 5 `MINOR` master measurements + `truman-craft-vignette`/`seaside` + 3 environment levers) |
| 4. Knowledge Fog (hero / director / viewer) | `DecisionModule.facts` (`4` `DecisionKnowledgeState` values) | Validated in `FilmPackage` | **Wired live** in Act 04 (`04 / DECISION`, `ENDING`, `decision-fog`: 3 perspectives `HERO`/`SYSTEM`/`VIEWER` linked to `DecisionModule.facts`) |
| 5. Relationship Observatory (Before → After) | `RelationshipModule.events[].dimensions` (12/12 Truman, 13/13 Fast & Furious) | Validated in `FilmPackage` | **Wired live** in Act 03 (`03 / BONDS`, `MAJOR`, `relationship-observatory`: marriage + friendship, spoiler-scoped characters, 2 article duels, `hold-01`) |
| 6. Decision Chamber (freedom / pressure / options / cost) | `DecisionModule` + `AutopsyModule` | Validated in `FilmPackage` | **Wired live** in Act 04 (`decision-fog`: `truman-mod-decision`, `truman-mod-autopsy` 4 anchors, `truman-mod-creator`) |
| 7. BATTLE (Truman × Havel × Christof) | `FilmComparison` + `FilmComparisonView` | `comparisonId` validated | **Wired live** in Act 05 (`05 / BATTLE`, `ENDING`, `battle-arena`: 3 sides, 7 dimensions, 4 historical sources, `limitation` + 3 `analogyBoundaries`) |
| 8. Narrative Permission (Depiction ≠ Endorsement) | `PermissionModule` | Validated in `FilmPackage` | **Wired live** in Act 04 (`ENDING`, excluding `FULL` `truman-perm-voyeur`) & Act 06 (`FULL`, unlocking viewer mirror) |
| 9. Production dossier links (`/making`) | `ProductionDossier` (108 sources, 117 claims) | **Wired live** in Act 01 (3 claims) | **Wired live** across all 6 acts (14 `CONFIRMED` primary/secondary claims with per-item `spoilerLevel`) |
| 10. Biblical & moral synthesis | `MoralAnalysisModule`, `BiblicalSynthesisModule`, `FinalSynthesisModule` | Validated in `FilmPackage` | **Wired live** in Act 06 (`06 / SYNTHESIS`, `FULL`, `moral-synthesis`: 11 Scripture refs, 6 facets, 3 `theologicalGuardrails`, `truman-ev-guards`) |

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

---

## 5. Wave 2 Addendum — All 6 Canonical Acts & Engineering Integration Guide

### Full Truman Show Expedition Map (`theTrumanShowInvestigation`)

| # | `slug` / `code` | `spoilerLevel` | `mechanic.kind` | Canonical sources projected server-side (zero duplication) |
|---|---|---|---|---|
| 1 | `sirius` / `01 / SIRIUS` | `NONE` | `evidence-triangulation` | `truman-sc-day-10909` (6 lenses), 7 `NONE` evidence, `still:light`, `illu-truman-caric-tag`, `totals:master`, 3 `/making` claims |
| 2 | `craft-fear` / `02 / FORM & FEAR` | `MINOR` | `craft-telemetry` | `truman-sc-paranoia` (6 lenses), `CraftModule` (`vignette` w/ `detail` + `seaside`), 5 `MINOR` master measurements (`window:library`, `window:panic`, `hold:hold-02`, `silence:silence-02/03`), 3 counterfactual environment levers, 4 stills, 3 `/making` claims |
| 3 | `bonds` / `03 / BONDS` | `MAJOR` | `relationship-observatory` | `truman-sc-mococoa` (6 lenses), `truman-mod-relationship` (3 `MAJOR` events w/ `dimensions`, `truman-rel-end` withheld!), `truman-mod-friendship` (3 events), spoiler-projected characters (Truman's `ENDING` interpretation withheld!), 2 article duels (`kitchen`, `promise`), `hold:hold-01`, 3 stills, 2 illustrations, 2 `/making` claims |
| 4 | `decision-fog` / `04 / DECISION` | `ENDING` | `decision-fog` | `truman-sc-final-act` (6 lenses), `truman-mod-decision` (3 options, 4 facts, 4 pressures, 4 duties), 3 Knowledge Fog layers (`HERO`/`SYSTEM`/`VIEWER`), `truman-mod-autopsy` (4 anchors w/ `point`), `truman-mod-permission` (5 `<= ENDING` assessments; `FULL` `truman-perm-voyeur` withheld!), `truman-mod-creator`, Duel 03 (`freedom`), `window:wall`, `silence:silence-01`, 3 stills, 3 illustrations, 2 `/making` claims |
| 5 | `battle` / `05 / BATTLE` | `ENDING` | `battle-arena` | `truman-comparison` (Truman × Václav Havel × Christof, 7 dimensions, 4 historical sources, explicit `limitation`), `defaultPair: ["truman", "havel"]`, 3 `analogyBoundaries`, 2 stills, 1 illustration, 1 `/making` claim |
| 6 | `synthesis` / `06 / SYNTHESIS` | `FULL` | `moral-synthesis` | `truman-mod-moral`, `truman-mod-biblical` (11 Scripture refs), `truman-mod-final` (6 facets), `truman-mod-permission` (unlocks `truman-perm-voyeur`), `truman-ev-guards`, 3 `theologicalGuardrails`, 3 illustrations, 3 `/making` claims |

### Backward Compatibility & Narrowing for ENGINEERING MAX

- **Zero breaking changes for Wave 1 `SIRIUS`:** `EvidenceTriangulationMechanic` keeps its exact shape, and `InvestigationSessionState` stays at `schemaVersion: 1` (Wave 1 saved payloads parse with `recoveredFromError: false`).
- **Discriminated union narrowing:** `ProjectedInvestigationAct.mechanic` is now `ProjectedInvestigationMechanic` (6 kinds). Use `switch (act.mechanic.kind)` or the exported type guards:
  - `isEvidenceTriangulationMechanic(act.mechanic)`
  - `isCraftTelemetryMechanic(act.mechanic)`
  - `isRelationshipObservatoryMechanic(act.mechanic)`
  - `isDecisionFogMechanic(act.mechanic)`
  - `isBattleArenaMechanic(act.mechanic)`
  - `isMoralSynthesisMechanic(act.mechanic)`
- **Additive Wave 2 local state patches (`upsertActProgress`):**
  - `setFactorState: { factorId, stateId }` (`craft-telemetry`)
  - `addInspectedRelationshipId: string` (`relationship-observatory`)
  - `addRevealedFogLayerId: string` & `selectedDecisionOptionId: string` (`decision-fog`)
  - `comparedBattlePair: [string, string]` (`battle-arena`, degenerate equal pairs sanitized away)
  - `addInspectedFacetKey: string` (`moral-synthesis`)
- **Clean merge guarantee with PR #153 (`d14a00e`) & ENGINEERING MAX (`0b22524`):** Verified via `git merge-tree --write-tree` (0 conflicts) and 100% ID parity across all 197 referenced article/section/block/duel/still anchors.

---

## 6. Wave 3 Addendum — Zero-Hardcode Server Facade, Bidirectional Navigation, Multi-Act 6-Lens Depth & Film 002

### A. Zero-Hardcode Route Facade (`src/data/investigation-registry.ts`)

Replaces all `slug === "the-truman-show"` checks in `/films/[slug]/dive/page.tsx` and `/films/[slug]/page.tsx`:

```ts
// src/app/films/[slug]/dive/page.tsx
import {
  listInvestigatableFilmSlugs,
  projectFilmInvestigationForSlug,
} from "@/data/investigation-registry";

export function generateStaticParams() {
  return listInvestigatableFilmSlugs({ includePreview: isPreviewContentEnabled() }).map((slug) => ({ slug }));
}

const investigation = projectFilmInvestigationForSlug(slug, level, {
  requestedActSlug: query.act,
  stills: filmStillsServable(),
  includePreview: isPreviewContentEnabled(),
});
```

- Automatically binds registered per-film master measurement resolvers (`measurementResolversBySlug`), `/making` production dossiers and generated illustrations.
- Enforces the publication visibility gate fail-closed: `status !== "published"` packages (such as draft Film 002) return `null` unless `includePreview: true`.

### B. Bidirectional `Article ↔ Investigation` Index & Localized Spoiler Labels (`src/lib/film-investigation.ts`)

- `projectFilmInvestigationEntryForSlug(slug, level, { includePreview })` returns `ProjectedInvestigationEntry`:
  - `unlockedActCount`, `lockedActCount`, `entryHref`, `firstVisibleAct`, `nextLockedAct` (spoiler-safe teaser only).
  - `sectionAnchors: Record<articleSectionId, ProjectedInvestigationSectionAnchor[]>` — reverse-indexed **strictly from visible acts at `level`**, enabling contextual jump links from any chapter of `article-view.tsx` into the matching interactive act without film-slug hardcoding or spoiler leaks.
- `INVESTIGATION_SPOILER_LABELS_RU` provides canonical Russian labels for all 5 `SpoilerLevel` tiers so locked-act buttons never expose raw enum strings (`MINOR`/`MAJOR`/`ENDING`/`FULL`).

### C. Multi-Act 6-Lens Scene Depth (`the-truman-show-canonical.ts` + `the-truman-show-investigation.ts`)

Bounded 6-lens readings (`FilmSceneReading[]`) now cover **4 verified pivot scenes** across Acts 01–04 (automatically enriching both `FilmQuestEngine` and the canonical article `scene-table.tsx` with zero UI duplication):

| Act | Scene | Tier | Grounded within scene |
|---|---|---|---|
| `01 / SIRIUS` | `truman-sc-day-10909` | `NONE` | `truman-ev-light`, `truman-ev-light-explanation` |
| `02 / FORM & FEAR` | `truman-sc-paranoia` | `MINOR` | `truman-ev-radio`, `truman-ev-europe`, `truman-ev-elevator` |
| `03 / BONDS` | `truman-sc-mococoa` | `MAJOR` | `truman-ev-mococoa`, `cocoa-subtitles`, `tools-subtitles`, `knife`, `knife-tools`, `meryl-held`, `knife-call` |
| `04 / DECISION` | `truman-sc-final-act` | `ENDING` | `truman-ev-wall`, `truman-ev-dialog`, `truman-ev-nocamera`, `truman-ev-exit` (`FULL` `truman-ev-guards` excluded) |

### D. Real Second Film Proof (`src/data/films/the-fast-and-the-furious-investigation.ts`)

Film 002 (`the-fast-and-the-furious`, `draft` / `TARGET_ONLY` / `SECONDARY_SOURCES`) now ships a live, registry-validated **4-act draft investigation** (`01 / HEIST` `evidence-triangulation`, `02 / TRUST` `relationship-observatory`, `03 / KEYS` `decision-fog`, `04 / TABLE` `moral-synthesis`) — hidden in production builds, immediately testable in preview mode inside the exact same `FilmQuestEngine` without adding a single film-specific branch.


