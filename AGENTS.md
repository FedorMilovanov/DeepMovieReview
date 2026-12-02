# DeepMovieReview — coding agent entrypoint

Before changing product behavior, data contracts or visual language, read:

1. `README.md`
2. `docs/09-AGENT-BUILD-RULES.md`
3. `docs/14-HOMEPAGE-LAUNCH-CUT-V1.md`
4. `docs/15-HOMEPAGE-DATA-CONTRACTS.md`
5. `docs/16-HOMEPAGE-ASSET-MOTION-PERFORMANCE-SPEC.md`
6. `docs/05-TECHNICAL-ARCHITECTURE.md`
7. `docs/28-PILOT-FILM-SELECTION.md`
8. `docs/29-FILM-001-INGEST-STATUS.md`
9. `docs/30-FILM-001-SECONDARY-RESEARCH.md`

## Current implementation phase

Phase 1 — Film 001 vertical slice / canonical analysis.

Film 001 is **The Truman Show (1998)**, published in the registry with a LOCKED edition and an evidence graph. Review bases distinguish subtitle records, sampled frames, supplied clip frames and pending checks; the recorded master digest does not by itself establish a new complete viewing or audio review. Continue improving the analysis and its traceability without letting secondary sources or memory substitute for the film.

## Non-negotiable implementation boundaries

- Next.js 16.4.x App Router + strict TypeScript. Prefer Server Components unless browser state or interaction requires a client boundary.
- Meaningful content, navigation, evidence and conclusions stay in semantic DOM. GPU is progressive enhancement.
- Application routes and projections read film data only through `src/data/film-registry.ts`.
- `src/data/film-fixtures.ts` is the raw construction source for structural fixtures. Real film packages live separately under `src/data/films/`. Do not import either raw source from routes or presentation components; application reads go through `src/data/film-registry.ts`.
- `src/lib/film-package.ts` is the canonical runtime content contract. Do not reintroduce a parallel homepage/editorial schema.
- Homepage content is a read-model produced by `src/lib/homepage-projection.ts`, not a second hand-authored review. Do not make optional analytical slices mandatory merely to satisfy homepage composition.
- `src/lib/film-package-integrity.ts` is a publish/build gate. Never bypass or weaken referential validation to make fixture data compile.
- Outside the explicit `SECONDARY_SOURCES` research tier, every high-level interpretive claim in a real-film package — including draft authoring after master lock — must trace to canonical evidence/source records. Research-tier claims are provisional hypotheses only: they must trace to declared non-`film-edition` research evidence and must never be presented or inherited as canonical without re-verification against the locked master. Do not use generic draft status as a bypass for unsupported analysis.
- Relationship, Family/Youth and Moral Analysis module-level summary prose is itself an interpretive claim. Real-film summaries use `summarySupport`; nested-item support does not silently substitute for unsupported summary prose.
- Real-film Story is also evidence-backed: the Story summary uses `summarySupport`, every plot beat uses its own `support`, and a real-film Story module cannot exist with zero beats.
- Decision / Knowledge Fog context is evidence-backed record-by-record: each available option, knowledge fact, pressure and duty/good uses its own `support`. The editorial judgment keeps separate support.
- Real-film packages must declare `FilmPackage.ingest.edition`. The edition state machine is `TARGET_ONLY → MASTER_IDENTIFIED → LOCKED`: `TARGET_ONLY` means a target is selected but not measured; `MASTER_IDENTIFIED` requires exact measured master identity/runtime/timestamp metadata but still forbids canonical promotion; only `LOCKED` may own canonical scenes/evidence. The explicit `FilmPackage.research.state = "SECONDARY_SOURCES"` tier may coexist with either pre-lock state and carry **DRAFT-only** scene estimates, non-`film-edition` secondary-source evidence and analytical working modules, but it is structurally unpublishable. Identifying a master never promotes research hypotheses automatically; re-verify them record-by-record, then remove the research tier and transition to `LOCKED` atomically. Every canonical evidence record must reference the locked `film-edition` source.
- Exact-master structural segmentation and editorial scenes are different domain layers. `FilmPackage.ingest.masterSegmentation` may store objective container/disc segments only after the exact master is measured. Never mechanically promote embedded chapters, playlist marks or container segments into `FilmPackage.scenes`; editorial scene boundaries remain semantic claims that require independent master review.
- Real-film Sources/Method metadata is required from the start: `methodologyVersion`, `editorialRevision` and human-readable `analyzedEdition` must never be blank. `lastReviewedAt` remains a publication/review gate.
- In the `SECONDARY_SOURCES` tier, every `kind: "reference"` source must declare an explicit `researchRole` (`primary-material`, `institutional-academic`, `professional-reference`, `database-transcript`, or `tertiary-community`). This is provenance classification, **not** a numeric quality score. Never infer the role from a hostname at render time.
- Canonical real-film scenes live in `FilmPackage.scenes` with numeric timestamp seconds and verification state. Outside the explicit `SECONDARY_SOURCES` tier, evidence `sceneId` references must resolve to `VERIFIED` scenes. Research-tier evidence may reference only `DRAFT` scene estimates until master-lock re-verification. Numeric evidence timestamps must fall inside the referenced scene range in either tier.
- Scene-linked evidence and Scene Autopsy modules may be **equally or more** spoiler-restricted than their referenced scene, never less. This applies to both research-tier DRAFT scene estimates and canonical VERIFIED scenes. Do not downgrade a protected scene by labeling derived evidence/module content `NONE` or another lower level.
- Every real-film canonical evidence record — including draft authoring after master lock — must carry both a canonical `sceneId` and numeric `timestampSeconds`, and the referenced scene must be `VERIFIED`. Published real-film packages additionally may contain only `VERIFIED` scenes.
- For real films, explicit-level claims may only cite support/counterevidence that is equally or less spoiler-restricted than the claim itself. The same monotonic rule applies to Craft pressure → craft observation and Scene Autopsy anchor → evidence references.
- Character evidence is split by visibility layer: `profileSupport` belongs to wants/fears/contradiction at the profile spoiler boundary; `interpretiveSupport` belongs to believes/self-deception/arc/argument fields at the interpretive boundary. Never reuse one support object across both layers.
- Stable IDs, not display names, own cross-entity references. Relationships use `participantCharacterIds`; decisions and attributable moral events use stable character IDs.
- Spoilers are a data projection boundary. Filter nested protected content through `src/lib/film-module-projection.ts` before it enters the render tree. Real film data projected onto the homepage is spoiler-safe by default; do not bypass that projection for visual convenience.
- `ExperienceQualityProvider` owns runtime quality, renderer backend, Lite/reduced-motion preferences and degradation. Do not create a second motion/capability state machine.
- Motion owns DOM/layout animation; Three/R3F owns GPU/3D. Do not overlap animation ownership for the same element without an explicit architectural reason.
- Experience target: an analysis surface is a spatial, nonlinear, cinematic investigation with a deep content base — not a quiz, a flat table, or a linear scroll-with-drawers as the primary experience. Tables, segmented choices and drawers are supporting instruments only, never the experience itself. Move toward `docs/supermax/EXPERIENCE-CONTRACT.md` incrementally (hard refactor only by a justified, recorded decision); normative form in `docs/09-AGENT-BUILD-RULES.md` §26–27.
- Editorial: reader-facing copy carries meaning, never service provenance, bureaucratese, explanations of the obvious or engineering schema labels. The distinction "drawing, not a film frame" stays in the model caption and in alt/screen-reader text, never as a visible caption. See `docs/supermax/EDITORIAL-STANDARD.md` and `docs/09-AGENT-BUILD-RULES.md` §34–35.
- Reader-facing prose carries no internal process tokens: tracker issue numbers, hash-algorithm names, container/codec identifiers, package schema serials, editorial status jargon ("залоченное издание") or notes about how the numbers are produced. Method belongs in the registry, where it is asserted; the article carries the reading. When a paragraph reports both publication and a later re-check, name which event is which — a note update is not a new edition.
- A timecode shown to a reader must agree with the measured seconds it sits beside, in the same record. Labels copied from a neighbouring plate send the reader to the wrong shot. Cross-references to another session and scripture verses are not timecodes and must not be judged as such.
- One fact, one answer across surfaces. If the registry records an independent re-count of the master, no card, note or closing may state that the file was not re-checked. Divergent surfaces are a defect even when each is individually well written.
- Quality bar: a `/labs/*` prototype is not a feature. Promotion into the canonical reading path requires the measured gate in `docs/supermax/QUALITY-BAR.md` and `docs/09-AGENT-BUILD-RULES.md` §28 — real wired content and licensed stills, zero fixture strings, CLS/axe/reduced-motion budgets, nonlinearity, battle-approved art direction. Top level is canonical depth multiplied by lab spatiality, verified by measurement on the exact SHA.
- `fixture` content is structural test data, never a published moral, psychological or biblical judgment. `/labs/*` remains permanently `noindex`; public indexing requires an indexing request, a published configured homepage feature **and preview content disabled**. On a real deployment host the request defaults to enabled unless explicitly overridden; preview deployments and preview-content builds remain non-indexable. `noindex` is not access control: production fixture/draft film routes require `DMR_PREVIEW_CONTENT_ENABLED=true`, and a public prelaunch homepage must not project fixture/draft FilmPackage content.
- Preserve `Depiction ≠ Endorsement`, `Explanation ≠ Justification`, `Representation ≠ Prescription`, `Editorial ≠ Crowd`, and `Moral Severity ≠ Film Quality`.

## Quality gates

Before calling a branch merge-ready, the exact PR head must pass locked install, typecheck, domain regression tests, lint, preview production build/smoke, the headless-Chrome browser/accessibility audit, a clean public production rebuild and public access/security smoke checks. Do not infer correctness from an older green commit after the head has moved.

Any new dependency with an install lifecycle script requires explicit review and a version-pinned `allowScripts` entry; `.npmrc` keeps unreviewed install scripts fail-closed.

## Next.js specifics

Route `params` and `searchParams` are asynchronous. Keep client boundaries narrow and serializable. Film slugs are generated from the validated registry; unknown slugs are not valid dynamic content. Remember that Next.js streamed `notFound()` responses can carry HTTP 200 while rendering the canonical not-found boundary, so tests must verify the semantic not-found result rather than assuming status alone.

## Environment and workstation policy

Single edition for #147 / #151 / #158 / #159 / #160. The normative source is AuditRepo
`references/ARENA_AGENT_MASTER_PROMPT.md` at MAIN `f7d8b98cf8d289c349c2b9cb9dde8565ed6db9e8`
(PR #602, merged), with `CAPABILITY_MATRIX.md` as the registry and the subject modules
(`ARENA_BROWSER_READINESS.md`, `ARENA_HOST_TOOLS_NETWORK.md`, `ARENA_GIT_WORKFLOW.md`) read on demand.
It is linked, not copied here. `ARENA_ENVIRONMENT_PASSPORT.md` is dated history, not a guarantee for
the current instance.

- Discover before installing, enable safely, then verify with a real task-relevant operation — not
  `--version`. Classify and never merge states: `READY_VERIFIED`, `INSTALLED_SMOKE_TEST_PASS`,
  `AVAILABLE_NOT_TESTED`, `BLOCKED_WITH_EVIDENCE`, `NOT_REQUIRED`, `UNKNOWN`. "Not verified" is not
  "unavailable"; a binary on disk is not a working browser; Chromium proves nothing about
  Firefox, WebKit or a physical device.
- A tool is not absent merely because it is missing from `PATH` or invisible in the UI. Before
  reporting `BLOCKED_WITH_EVIDENCE`, check the plausible alternate routes and record the exact error
  class for each. A `403` from a rate-limited API is not a `404`: it does not prove a file or
  repository is missing.
- Browser fallback, verified in this repository's audit rounds: `@sparticuz/chromium` +
  `playwright-core` installed **outside** the repository (`npm install --prefix /tmp/arena-browser`),
  its bundled `bin/al2023.tar.br` unpacked to a private directory, and that directory **prepended**
  to `LD_LIBRARY_PATH`. Never `LD_PRELOAD`, never copying libraries into system directories, never a
  browser dependency in `package.json`. Decompress with Node's `zlib.brotliDecompressSync` (the
  sandbox Python has no `brotli` module) and extract with an explicit guard: reject path escapes,
  devices and links pointing outside the destination. Python here is 3.11, so `tarfile`'s `filter=`
  argument does not exist — check each member yourself rather than calling bare `extractall()`.
- `playwright install` cannot work here: its CDNs are outside the allowed egress. Do not retry it in
  a loop, and do not install `@playwright/browser-*` hoping for a binary — those packages are ~15 KB
  install-time downloaders for the same blocked CDN. The fallback does not replace the native
  Firefox/WebKit/AT gates; three-engine and assistive-technology claims stay CI-attributed.
- Remote Desktop and other paid or heavyweight surfaces are for a **proven blocker**, never to repeat
  a check an available API already answers. Classify real load before running it, one heavy job at a
  time, with a deadline and controlled cleanup of your own processes only — no blanket kills.
- Long-lived servers go through the host process lifecycle and are stopped explicitly. After any host
  tool that writes into the worktree, check `git status` and stage **explicit paths**, never
  `git add -A`.
- Attribute every environment measurement to the exact SHA and the surface it ran on (sandbox shell,
  host tool, browser, remote desktop are different surfaces with different files, network and
  persistence). Report what was not proven alongside what was.
- Publish an audit round as **one commit, not two**. CI cancels in-progress runs on every push to the
  PR branch (`concurrency.cancel-in-progress`), so a follow-up "fill the delivery table" commit kills
  the round's own run seconds after it starts — the browser audit and the reader gates then never
  execute. Post the PR comment first, reference it from the report, commit once, push, and record the
  round's SHA by editing that comment: comment edits do not trigger CI.
