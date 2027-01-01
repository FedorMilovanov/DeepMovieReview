# MOVIE · Начало работы в любом чате

Эти правила действуют для всего репозитория DeepMovieReview. Работай с реальным сайтом и продолжай принятое решение. Владельцу не нужно заново пересказывать историю MOVIE.

1. Прочти последнюю задачу владельца. Сверь `git status -sb`, `git log -1 --oneline`, удалённую ветку и чужие незавершённые изменения. На момент принятия правил общая работа идёт в `codex/movie-scene-reader`. Если она уже включена в основную линию, продолжай с актуального потомка. Не пересоздавай старую ветку и не перезаписывай чужую работу.
2. Выполни `npm run movie:brief` из корня. Без Node открой [замысел](docs/00-PROJECT-CHARTER.md) и [ход работ](docs/07-ROADMAP.md). При просьбе «продолжай» бери первую открытую задачу с учётом свежих указаний. Проверь, что проблема ещё есть. Исправь её и проверь результат на месте. Новый общий аудит нужен только по запросу либо при реальном расхождении источников.
3. [Правила реализации](docs/09-AGENT-BUILD-RULES.md) действуют вместе с этими ограничениями. По задаче открой [редактуру](docs/MOVIE-EDITORIAL.md), [главную](docs/11-HOMEPAGE-ARCHITECTURE.md), [маршруты](docs/06-EXPERIENCE-BLUEPRINT.md) или [проверки показа](scripts/movie/README.md). [Указатель](docs/README.md) отделяет практические инструкции от исследований и истории.
4. Возьми одну завершённую задачу в общей линии. Доведи до читателя содержание, переходы, состояние после возврата и запасной вариант без эффектов. Сопоставь исходник и результат. В [ходе работ](docs/07-ROADMAP.md) оставь точное продолжение, доказательство принятого изменения и границы проверки. Запусти `npm run movie:check`. Публикация и слияние требуют своих оснований.

## Что сохраняем при любых изменениях

- MOVIE — многофильмовый журнал о человеке, поступке и языке кино. На главной сначала замысел и молнии, затем видео, ведущие в разборы по сценам. У статей свои иллюстрации. «Форсаж» на публике остаётся анонсом.
- Сохрани интерактивный 3D-разбор, путь по порядку и свободу исследования. «Герои и поступки» — самостоятельное большое чтение с прямым входом. Короткий портрет и модальное окно его не заменяют. Не требуй пройти показ ради статьи.
- Различай нравственную оценку поступка и ошибки кинематографистов. Отличай зрителя фильма от зрителя передачи внутри сюжета. Не приписывай читателю вину, веру или ответ. Писание приводи в контексте и только по существу. Зеркалу с залом не нужна ссылка на бревно.
- Сохраняй сильную работу прежних авторов. Старые названия, квоты цитат, назначения исполнителей, задания по отдельным PR и отчёты о прохождении проверок не становятся действующими поручениями. [Карта находок](docs/MOVIE-HERITAGE.md) помогает вернуть конкретную идею без отката всей версии.

## Если источники расходятся

Новое прямое решение владельца по продукту уточняет старое. При изменении замысла обнови [решения](docs/10-OPEN-QUESTIONS.md), соответствующее правило и проверку в том же изменении. Устав задаёт цель, профильные правила — исполнение, дорожная карта — очерёдность. Код и воспроизведение на конкретной ревизии показывают фактическое состояние. Старый снимок, число тестов или запись «готово» не отменяют замечание владельца. Не отменяй требования безопасности, источников, доступности и разделения режимов ради сходства с макетом.


## Non-negotiable implementation boundaries

- Next.js 16.4.x App Router + strict TypeScript. Prefer Server Components unless browser state or interaction requires a client boundary.
- Meaningful content, navigation, evidence and conclusions stay in semantic DOM. GPU is progressive enhancement.
- Application routes and projections read film data only through `src/data/film-registry.ts`.
- `src/data/film-fixtures.ts` is the raw construction source for structural fixtures. Real film packages live separately under `src/data/films/`. Do not import either raw source from routes or presentation components; application reads go through `src/data/film-registry.ts`.
- `src/lib/film-package.ts` is the canonical runtime content contract. Do not reintroduce a parallel homepage/editorial schema.
- Check the actual home route in `src/app/page.tsx` and its cover selector `src/data/cover-reel.ts`. Preserve the constraints in `src/lib/homepage-projection.ts` where used. Keep one film record across all projections. Do not make optional analytical slices mandatory merely to satisfy homepage composition.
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
- `fixture` content is structural test data, never a published moral, psychological or biblical judgment. `/labs/*` remains permanently `noindex`; public indexing requires an indexing request, a published configured homepage feature **and preview content disabled**. On a real deployment host the request defaults to enabled unless explicitly overridden; preview deployments and preview-content builds remain non-indexable. `noindex` is not access control: production fixture/draft film routes require `DMR_PREVIEW_CONTENT_ENABLED=true`, and a public prelaunch homepage must not project fixture/draft FilmPackage content.
- Preserve `Depiction ≠ Endorsement`, `Explanation ≠ Justification`, `Representation ≠ Prescription`, `Editorial ≠ Crowd`, and `Moral Severity ≠ Film Quality`.

## Quality gates

Before calling a branch merge-ready, the exact PR head must pass locked install, typecheck, domain regression tests, lint, preview production build/smoke, the headless-Chrome browser/accessibility audit, a clean public production rebuild and public access/security smoke checks. Do not infer correctness from an older green commit after the head has moved.

Any new dependency with an install lifecycle script requires explicit review and a version-pinned `allowScripts` entry; `.npmrc` keeps unreviewed install scripts fail-closed.

## Running browser audits in restricted sandboxes

Use the exact CI build mode before comparing results: the app-shell preview uses
`DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test`
for `npm run build` and the same mode when starting production. The public build is a separate gate;
a single-entry published index is not the preview fixture catalogue.

`browser-audit.mjs`, `reader-regression.mjs`, `mobile-path-audit.mjs` and `reading-quality-audit.mjs`
read `BASE_URL` from the environment, not positional arguments. Select engines/output directories with
the corresponding `READER_*`, `MOBILE_*` and `READING_*` variables. Other scripts (for example
`canonical-reader-audit.mjs`) do accept a URL argument: inspect the actual entrypoint rather than assuming.

If the browser CDN is unavailable, choose an installed Chromium via `CHROME_BIN` and list the engines actually exercised. Never report a Chromium-only run as Firefox, WebKit or native Safari evidence.

## Next.js specifics

Route `params` and `searchParams` are asynchronous. Keep client boundaries narrow and serializable. Film slugs are generated from the validated registry; unknown slugs are not valid dynamic content. Remember that Next.js streamed `notFound()` responses can carry HTTP 200 while rendering the canonical not-found boundary, so tests must verify the semantic not-found result rather than assuming status alone.

## Owner-directed delivery and visual craft

Follow the mandatory owner directive in `docs/09-AGENT-BUILD-RULES.md` §26. Inspect real pages and interactive screenshots, continually improve weak visual decisions, protect explicit owner feedback, reuse the visual library with provenance, and deliver actual accepted improvements through the one integration candidate. Tests protect invariants, not every historical aesthetic choice. Do not substitute counts of audits, screenshots or commits for product quality. Existing release gates and approval rules remain in force.
