# DeepMovieReview

**Reader-oriented guide:** [evidence-backed engineering case](CASE_STUDY.md) · [editorial ownership and rights](OWNER.md) · [private vulnerability reporting](SECURITY.md). This repository builds a film-analysis experience; it does not own film masters, soundtracks or stills, and a `LOCKED` edition does not by itself prove a complete independent rewatch.

**DeepMovieReview** is an interactive platform for deep analysis of cinema as stories about people. It combines plot and story structure, characters and psychology, relationships, family/youth/social formation, themes and worldview claims, narrative teaching signals, filmmaking craft, scene-level moral analysis, difficult decisions, biblical principles, editorial synthesis and — later — a clearly separate audience/community layer.

The repository is now in **Film 001 vertical-slice production**. **The Truman Show (1998)** is marked `published` and uses a **`LOCKED` canonical edition**. Its evidence register distinguishes transcript, frame and pending checks; the recorded master identity does not imply that every scene has been independently rewatched with sound. Search indexing depends on the deployment policy and is disabled for previews. Structural fixture content remains separate and is not a published film judgment.

## Experience audit and next delivery

The [28 November product audit and implementation plan](docs/77-DEEP-EXPERIENCE-AUDIT-AND-PLAN.md) separates current code findings from proposed work: reader journeys, research QUESTS, deep editorial content, desktop/mobile composition and bounded delivery gates. Film pages now have a cinematic dossier entrance, early spoiler controls, a native six-lens scene investigation where canonical material exists, and guided reading routes with session-only notes. The scene entrance reuses the existing safe projection and evidence rather than inventing a parallel review. This is not yet a complete quest engine. Screenshots and the bounded browser report are in [assets/previews](assets/previews/); run `CHROME_BIN=/path/to/chrome BASE_URL=http://127.0.0.1:3000 npm run audit:dossier` to reproduce the dossier checks.

## Core thesis

DeepMovieReview is intentionally **not** a sin counter, parental-content checklist, or Christian reskin of a conventional movie-rating platform.

Interpretive axioms:

- **Depiction ≠ Endorsement**
- **Explanation ≠ Justification**
- **Representation ≠ Prescription**

Product invariants:

- **Editorial ≠ Crowd**
- **Moral Severity ≠ Film Quality**
- **Popularity ≠ Biblical Authority**
- claims should be traceable to evidence
- spoiler state is structured data, not a CSS blur
- GPU effects enhance meaning but never own it

The intended analytical progression is:

`FILM → STORY → PEOPLE → RELATIONSHIPS → IDEAS → TEACHING / NARRATIVE PERMISSION → CRAFT / SYMPATHY → MORAL FORENSICS → BIBLICAL LENS → SYNTHESIS`

The visual direction remains **Cinematic Moral Forensics**, but the product is broader than moral-event counting. A film must first be understood as film: story, people, relationships, form, values and claims about life.

## Local development

The repository requires **Node.js 24.x**. This is a fail-fast contract: `.npmrc` enables `engine-strict=true`, so dependency installation on another Node major must fail instead of continuing with an unsupported runtime.

```bash
node --version
npm ci
npm run dev
```

For the full local quality gate, install **FFmpeg and ffprobe** on your PATH;
`npm test` uses them to exercise evidence-bundle tooling with synthetic media
(no film master is required). Then run:

```bash
npm test
npm run typecheck
npm run lint
npm audit --audit-level=info
npm audit --omit=dev --audit-level=info
npm run build
```

A temporary, tested dev-only adapter routes the pinned ESLint toolchain's legacy
`minimatch` calls to a fixed upstream version. Its limited compatibility surface,
removal criteria and remaining ESLint support warning are documented in
[docs/69-DEPENDENCY-SECURITY.md](docs/69-DEPENDENCY-SECURITY.md).

Do not bypass the runtime contract with `--force` or by disabling `engine-strict`; use Node 24.x locally, matching CI.

## Current implemented foundation

The shell now proves the main architectural boundaries that Film 001 will depend on:

- Next.js App Router + strict TypeScript foundation;
- one canonical `FilmPackage` registry used by routes and homepage projections; optional homepage slices such as Family/Youth and Decision stay nullable rather than forcing every film into every module;
- build-time referential-integrity validation for evidence, sources, characters, decisions and analytical support;
- machine-readable real-film edition state machine: `TARGET_ONLY` selects a target, `MASTER_IDENTIFIED` records an exact measured viewing master while canonical promotion stays fail-closed, and only `LOCKED` permits canonical scene/evidence chains; the explicit `SECONDARY_SOURCES` research tier may coexist with either pre-lock state and may carry only provisional DRAFT scene estimates, secondary-source evidence and unpublishable working modules; `LOCKED` canonical evidence must cite the exact locked `film-edition` source;
- exact-master structural segmentation is modeled separately from editorial scenes: optional `ingest.masterSegmentation` may record complete embedded-chapter ranges for provenance/navigation once a master is measured, but those segments do not become `FilmPackage.scenes` automatically; editorial scenes still require independent master review and verification;
- real-film source metadata integrity: methodology version, editorial revision and human-readable analyzed edition are required already during draft authoring;
- canonical edition-bound `scenes[]` with numeric time ranges and verification state; outside `SECONDARY_SOURCES`, real-film evidence scene references must resolve to VERIFIED scenes, while research-tier references may point only to DRAFT scene estimates until lock-time re-verification; numeric evidence timestamps are range-checked in either tier;
- spoiler monotonicity from scene → evidence/autopsy: derived scene content may stay at the same level or become more restricted, never less restricted than its referenced scene, whether that scene is a research-tier DRAFT estimate or a canonical VERIFIED scene;
- evidence locator integrity: every canonical real-film evidence record — including LOCKED draft work — must include a VERIFIED scene ID plus numeric timestamp in the locked master; research-tier evidence instead remains explicitly provisional, references DRAFT scene estimates plus secondary sources, and must be re-anchored at master lock; published packages may contain only VERIFIED scenes;
- evidence-backed real-film authoring: interpretive ClaimSupport is required during LOCKED draft work, not deferred until publication;
- module-summary provenance: Relationship, Family/Youth and Moral Analysis summary prose has dedicated `summarySupport` instead of inheriting evidence implicitly from nested items;
- evidence-backed Story structure: real-film Story summary and every plot beat carry ClaimSupport; in the canonical LOCKED path that support resolves to VERIFIED scene/timestamp evidence, while `SECONDARY_SOURCES` support remains provisional until lock-time re-verification;
- evidence-backed Decision / Knowledge Fog: options, knowledge facts, pressures and duties/goods each carry ClaimSupport instead of relying only on the final editorial judgment; research-tier support stays provisional, while LOCKED support follows the canonical evidence chain;
- claim-support spoiler integrity for real films: explicit-level claims, Craft pressure assessments and Scene Autopsy anchors cannot depend on more revealing referenced evidence/observations;
- split character evidence graphs: base profile fields use `profileSupport`, deeper beliefs/arc interpretation use `interpretiveSupport`, and each layer is validated against its own spoiler ceiling;
- canonical evidence records shared by interpretive claims instead of copied prose evidence;
- structured Story, Characters, Relationships, Family/Youth, Meaning, Teaching Signals, Narrative Permission, Craft, Scene Autopsy, Decision, Moral Analysis, Biblical Synthesis, Final Synthesis and Sources/Method modules;
- one spoiler projection stage that removes forbidden nested data **before** presentation; the projected module array is shared by outline and renderer, and real featured-film homepage data is reduced to spoiler-safe `NONE` content before composition;
- spoiler-aware deep-link cleanup when a hash targets content hidden by a lower spoiler level;
- fixture/draft `noindex`, permanent `/labs/*` `noindex`, and a launch gate that defaults open when a host is configured (`DMR_SITE_URL` or the platform production host) and the featured film is published **with preview content disabled**. A Vercel preview is always closed, even if `DMR_SITE_INDEXING_ENABLED=true`; on other hosts that flag overrides the default in either direction. For non-Vercel previews without preview content, explicitly set `DMR_SITE_INDEXING_ENABLED=false` so a configured preview URL is not indexed. `DMR_PREVIEW_CONTENT_ENABLED=true` also closes indexing and separately gates non-published film routes; when preview content is disabled, the public prelaunch homepage does not project fixture/draft film data at all;
- adaptive experience runtime with Auto/Lite mode, reduced-motion control, document/offscreen awareness, renderer-backend reporting and measured quality downgrades;
- WebGPU-oriented Verdict Core with WebGL2/static fallback behavior and no semantic content trapped in canvas;
- visual asset manifest types with focal points, safe zones, depth maps, masks, provenance, responsive/DPR-aware variant selection and a fail-closed validated asset registry;
- semantic accessibility work for Six Lenses tabs and Scene Autopsy interaction;
- CI gates for locked dependency install, typecheck, domain regression tests, lint, preview production build/smoke, a real headless-Chrome DOM/accessibility/visual audit with screenshot evidence, and a clean public production rebuild/access-security smoke;
- strict npm install-script allowlisting rather than implicitly executing newly introduced dependency scripts.
- seven original cinematic platform masters with validated manifests, a production DOM-only Living Frame (pointer parallax + relight, static Lite/reduced-motion fallback) and P0 homepage interactions (lens grades/traces, scroll-spy pipeline, permission markers, craft-linked frame, EXAMINE SCENE autopsy, interactive spoiler ladder, workbench art + fog slider).
- Moral Lens cursor states, per-slug film stand-in art with shared view-transition morphing, scroll-aware header with mobile menu, expanded footer and a client-side film-index filter.

## Foundation documents

Start with these documents:

1. [`docs/00-PROJECT-CHARTER.md`](docs/00-PROJECT-CHARTER.md) — thesis, scope, differentiation and non-goals.
2. [`docs/01-VISUAL-CONSTITUTION.md`](docs/01-VISUAL-CONSTITUTION.md) — art direction, visual grammar and signature interactions.
3. [`docs/11-HOMEPAGE-ARCHITECTURE.md`](docs/11-HOMEPAGE-ARCHITECTURE.md) — full homepage research architecture.
4. [`docs/14-HOMEPAGE-LAUNCH-CUT-V1.md`](docs/14-HOMEPAGE-LAUNCH-CUT-V1.md) — selected launch sequence and interaction/layout requirements.
5. [`docs/15-HOMEPAGE-DATA-CONTRACTS.md`](docs/15-HOMEPAGE-DATA-CONTRACTS.md) — structured homepage projections and canonical-domain boundaries.
6. [`docs/16-HOMEPAGE-ASSET-MOTION-PERFORMANCE-SPEC.md`](docs/16-HOMEPAGE-ASSET-MOTION-PERFORMANCE-SPEC.md) — asset, depth/mask, motion, quality-tier and performance rules.
7. [`docs/12-ANALYSIS-ONTOLOGY-V2.md`](docs/12-ANALYSIS-ONTOLOGY-V2.md) — whole-film analytical ontology.
8. [`docs/02-INFORMATION-ARCHITECTURE.md`](docs/02-INFORMATION-ARCHITECTURE.md) — long-term domain graph and conceptual schema.
9. [`docs/03-RATING-METHODOLOGY.md`](docs/03-RATING-METHODOLOGY.md) — analysis/rating methodology and separation of independent dimensions.
10. [`docs/04-COMMUNITY-AND-AUDIENCE.md`](docs/04-COMMUNITY-AND-AUDIENCE.md) — future viewer score, voting and anti-brigading foundations.
11. [`docs/05-TECHNICAL-ARCHITECTURE.md`](docs/05-TECHNICAL-ARCHITECTURE.md) — Next.js/React/Three.js architecture and progressive enhancement.
12. [`docs/06-EXPERIENCE-BLUEPRINT.md`](docs/06-EXPERIENCE-BLUEPRINT.md) — film-page experience library.
13. [`docs/07-ROADMAP.md`](docs/07-ROADMAP.md) — phased delivery plan.
14. [`docs/08-REFERENCE-AUDIT.md`](docs/08-REFERENCE-AUDIT.md) — visual, technical, ratings and competitor reference bank.
15. [`docs/13-HOMEPAGE-AND-CONTENT-RESEARCH-AUDIT.md`](docs/13-HOMEPAGE-AND-CONTENT-RESEARCH-AUDIT.md) — focused September 2026 homepage/content research.
16. [`docs/09-AGENT-BUILD-RULES.md`](docs/09-AGENT-BUILD-RULES.md) — non-negotiable implementation guardrails.
17. [`AGENTS.md`](AGENTS.md) — current coding-agent entrypoint and implemented invariants.

Implementation-state documents:

- [`docs/18-APP-SHELL-PHASE.md`](docs/18-APP-SHELL-PHASE.md)
- [`docs/19-DESIGN-SYSTEM-V1.md`](docs/19-DESIGN-SYSTEM-V1.md)
- [`docs/20-SPOILER-STATE-V1.md`](docs/20-SPOILER-STATE-V1.md)
- [`docs/21-FILM-PACKAGE-RENDERER-V0.md`](docs/21-FILM-PACKAGE-RENDERER-V0.md)
- [`docs/22-QUALITY-RUNTIME-V0.md`](docs/22-QUALITY-RUNTIME-V0.md)
- [`docs/23-VISUAL-ASSET-MANIFEST-V0.md`](docs/23-VISUAL-ASSET-MANIFEST-V0.md)
- [`docs/24-FILM-OUTLINE-SOURCES-V0.md`](docs/24-FILM-OUTLINE-SOURCES-V0.md)
- [`docs/25-CINEMATIC-UI-PLATFORM-2026.md`](docs/25-CINEMATIC-UI-PLATFORM-2026.md)
- [`docs/25-EXPERIENCE-CONTROLS-V0.md`](docs/25-EXPERIENCE-CONTROLS-V0.md)
- [`docs/26-FILM-DOMAIN-MODULES-V0.md`](docs/26-FILM-DOMAIN-MODULES-V0.md)
- [`docs/27-LIVING-FRAME-RD-RESULTS.md`](docs/27-LIVING-FRAME-RD-RESULTS.md) — measured A/B/C Living Frame decision.
- [`docs/28-PILOT-FILM-SELECTION.md`](docs/28-PILOT-FILM-SELECTION.md) — Film 001 selection and research boundary.
- [`docs/29-FILM-001-INGEST-STATUS.md`](docs/29-FILM-001-INGEST-STATUS.md) — historical September ingest checkpoint; superseded for live state.
- [`docs/72-FILM-001-DIRECT-MASTER-RECHECK.md`](docs/72-FILM-001-DIRECT-MASTER-RECHECK.md) — dated, independently hashed original-MKV sample witness and remaining verification boundaries.
- [`docs/30-FILM-001-SECONDARY-RESEARCH.md`](docs/30-FILM-001-SECONDARY-RESEARCH.md) — production/craft/development context kept separate from canonical film evidence.
- [`docs/61-POST-MERGE-AUDIT.md`](docs/61-POST-MERGE-AUDIT.md) — independent audit of the previous main revision.
- [`docs/63-FILM-001-CLIP-REVIEW.md`](docs/63-FILM-001-CLIP-REVIEW.md) — selected-frame provenance, findings and limits.
- [`docs/64-MERGE-READINESS.md`](docs/64-MERGE-READINESS.md) — local verification matrix and remaining merge gates.

[`docs/10-OPEN-QUESTIONS.md`](docs/10-OPEN-QUESTIONS.md) remains the backlog of unresolved product/methodology decisions rather than a statement of implemented behavior.

## Homepage Launch Cut v1

The launch grammar is deliberately narrower than the full research storyboard:

`ARRIVAL / LIVING FRAME → SIX LENSES → STORY → PEOPLE + RELATIONSHIP OBSERVATORY → FAMILY / YOUTH → MEANING → NARRATIVE PERMISSION → FORM SHAPES SYMPATHY → SCENE AUTOPSY → KNOWLEDGE FOG / DECISION → BIBLICAL LENS + SYNTHESIS → DISCOVERY`

The homepage intentionally delays Moral Core, the full Moral Timeline, community layers and dense score dashboards until the visitor understands the film-first analytical breadth.

## Whole-film analytical lenses

- **STORY** — premise, conflict, causality, structure and ending.
- **PEOPLE** — desires, fears, contradictions, beliefs, self-deception and arcs.
- **RELATIONSHIPS** — trust, truthfulness, power, boundaries, responsibility, conflict and repair.
- **FAMILY / YOUTH / FORMATION** — parents, authority, peer pressure, autonomy/rebellion, maturity and adult examples.
- **IDEAS / MEANING** — themes, narrative questions, worldview claims, purpose and meaning.
- **TEACHING / NARRATIVE PERMISSION** — what is rewarded, costly, normalized, questioned, ridiculed, romanticized or left unchallenged.
- **CRAFT / FORM** — how camera, editing, music, performance, humor and genre shape sympathy and imitation pressure.
- **MORAL FORENSICS** — acts, motives, knowledge, freedom, pressure, consequences, responsibility, repentance and redemption.
- **BIBLICAL LENS** — Scripture-grounded principles, qualifications, application and final synthesis.

## Signature interaction vocabulary

The visual system uses a small semantic grammar rather than arbitrary effects:

- **FRAME** — cinema / viewpoint
- **LENS** — examination
- **FRACTURE** — rupture / conflict
- **TRACE** — causality / relationship evolution / consequence
- **FOG** — limited knowledge / uncertainty
- **CORE** — structured synthesis / fingerprint
- **LIGHT** — truth / disclosure
- **FIELD** — only where a field/distribution visualization genuinely expresses the data

Primary signature systems include Living Film Frame, Six Lenses, Relationship Observatory, Message Field, Narrative Permission Map, Moral Lens, Scene Autopsy, Film Dissection, Moral Core, Moral Timeline, Decision Chamber / Knowledge Fog and — later — Audience Field / Moral Mirror.

## Audience/community layer

Community data is deliberately a later phase, but its separation is already an architectural invariant. Future audience ratings, dilemma votes, comments or corrections must not overwrite editorial analysis and must never be weighted by agreement with the editors. Popularity is descriptive data, not biblical authority.

## Current phase and next work

Current phase: **Phase 1 — Film 001 / The Truman Show published vertical slice and ongoing evidence review**.

The package has a LOCKED edition, scene/evidence registry and published analysis. Continue to:

- verify the original master and relevant continuous picture and audio when they are available; keep sampled frames, subtitles and pending observations distinct;
- deepen the analysis and counter-readings without exceeding the evidence or spoiler scope;
- complete current-head cross-browser, native assistive-technology and iOS checks before merging;
- calibrate any future numerical rubric and evolve persistence only after the vertical slice proves what is needed.

Do **not** begin by building a giant movie database or social network. Depth, verifiability and a usable reading experience come first.
