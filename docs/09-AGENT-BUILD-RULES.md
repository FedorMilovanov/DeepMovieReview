# MOVIE · Правила реализации и приёмки

[Начало](../AGENTS.md) · [Замысел](00-PROJECT-CHARTER.md) · [Текущая работа](07-ROADMAP.md) · [Редактура](MOVIE-EDITORIAL.md) · [Архив и назначение документов](README.md)

Приступая к задаче, прочти §26.0, §26.1.1 и §26.6. Остальные разделы уточняют требования по областям. Названия инструментов и сущностей нужны команде. Читатель должен узнать человека, место и вопрос. Если старая задача описывает другой порядок, следуй [нынешним решениям](10-OPEN-QUESTIONS.md).

## 1. Product invariants

Any implementation agent must preserve:

- `Depiction ≠ Endorsement`;
- `Explanation ≠ Justification`;
- `Representation ≠ Prescription`;
- `Editorial ≠ Crowd`;
- `Moral Severity ≠ Film Quality`;
- `Popularity ≠ Biblical Authority`;
- the film is analyzed as story/people/relationships/ideas/craft before final normative synthesis;
- relationships, themes/messages and social models can be first-class structured data;
- scene-level evidence can support high-level verdicts;
- structured data survives presentation changes;
- accessibility and Lite mode retain all meaning.

If a schema/API/component proposal violates one of these, stop and redesign it.

## 2. Do not collapse the domain model for convenience

Forbidden shortcuts:

- one `moral_score` column for everything;
- one `worldview_score` column standing in for argued claims;
- one `relationship_score` or `family_score` replacing actual analysis;
- storing all analysis as one Markdown blob;
- storing plot, character, relationship and theme observations only as prose if the product needs to query/compare them later;
- attaching scene timestamps only to the abstract film when multiple editions can exist;
- overwriting old rubric meanings in place;
- storing community votes in the same field as editorial judgments;
- treating every morally significant event as a “sin” when virtues, omissions, pressures, consequences and repentance also exist;
- treating protagonist == role model;
- treating unpunished == endorsed;
- treating represented == prescribed.

## 3. Whole-film analysis rule

Before building a film page, identify which of these domains are materially relevant:

- STORY;
- PEOPLE / CHARACTERS;
- RELATIONSHIPS;
- FAMILY / PARENTS / YOUTH / AUTHORITY;
- THEMES / NARRATIVE QUESTIONS;
- NARRATIVE CLAIMS / WORLDVIEW;
- TEACHING SIGNALS / NARRATIVE PERMISSION;
- CRAFT / FORM;
- MORAL EVENTS / DECISIONS;
- BIBLICAL PRINCIPLES.

Not every film uses every module. But no agent may assume the moral-event branch is the entire product.

## 4. Relationship-analysis rule

Relationships are not just collections of sex/romance content warnings.

When central, model:

- trust/honesty;
- responsibility;
- commitment/fidelity where applicable;
- power/boundaries;
- sacrifice;
- conflict;
- repair/reconciliation;
- enabling/manipulation;
- relationship arc across scenes.

Keep descriptive observation separate from normative assessment.

## 5. Family / youth rule

Do not reduce parent/teen analysis to `appropriate for children`.

Potential structured concerns include:

- adult presence/responsibility;
- authority quality;
- parental modeling/hypocrisy;
- boundaries/discipline;
- peer pressure;
- rebellion vs healthy autonomy;
- maturation;
- risky behavior and consequences;
- adult role models;
- the film's picture of adulthood.

Avoid assuming youth independence is automatically rebellion or that adult authority is automatically legitimate.

## 6. Message / teaching rule

Do not infer `the film teaches X` from one line of dialogue.

Message claims can draw from:

- explicit lesson;
- recurring pattern;
- role model/cautionary model;
- reward/cost;
- normalization;
- admiration/romanticization;
- humor/ridicule;
- ending resolution;
- counterevidence.

`UNCHALLENGED ≠ ENDORSED` remains a mandatory caution.

## 7. Craft-as-evidence rule

Camera, music, editing, performance, production design, humor and genre can be evidence for sympathy/meaning/stance.

Do not separate `film craft` so completely from analysis that it cannot support interpretive claims.

At the same time:

- empathy ≠ endorsement;
- visual beauty ≠ moral approval;
- satire requires contextual reading.

## 8. Version methodology-affecting data

Version at least:

- rubrics;
- score dimensions;
- taxonomies;
- editorial reviews;
- major story/character/relationship interpretations when revised materially;
- moral events;
- narrative claims;
- teaching signals / narrative permissions where methodology changes;
- community questions/options;
- aggregation algorithms.

Historical data must remain interpretable under the rules that produced it.

## 9. Visual implementation rule

Before adding an effect, identify its semantic primitive:

- FRAME;
- LENS;
- FRACTURE;
- TRACE;
- FOG;
- CORE;
- LIGHT;
- FIELD only if the project formally adopts it across multiple semantic uses.

If no primitive applies, document why a new primitive is necessary instead of silently adding another visual language.

## 10. GPU rule

GPU is enhancement, not content ownership.

Meaningful text, navigation, ratings, evidence and conclusions stay available in semantic DOM.

Every signature GPU module needs:

- load boundary;
- dispose lifecycle;
- WebGL2 or Lite fallback;
- reduced-motion behavior;
- touch behavior;
- keyboard-accessible functional equivalent where interaction matters;
- performance measurement.

## 11. No decorative overengineering

Do not add a dependency because it is fashionable.

For every major library, state its unique responsibility.

Example allocation:

- Motion: DOM/layout/gesture animation;
- Three.js: GPU/3D;
- TSL: new shader/material systems;
- GSAP: only bounded timeline/path/Flip use cases that are genuinely better than native/Motion alternatives.

Avoid overlapping animation ownership for the same element.

## 12. Route and transition rule

The content object should usually carry the transition.

Example: selected film artwork grows/recomposes into the film hero.

Avoid unrelated transition overlays unless the transition expresses a project concept such as Film Dissection.

## 13. Performance rule

No `works on developer RTX` acceptance criterion.

Every signature feature must be tested on:

- mid/low Android;
- iOS Safari;
- desktop Safari;
- Firefox;
- forced WebGL2;
- Lite mode;
- reduced motion.

Measure frame time, input responsiveness and asset cost.

## 14. Accessibility rule

WCAG 2.2 AA is the baseline.

In particular:

- dragging must have a non-drag alternative;
- custom cursor must never remove accessible focus;
- reduced motion must disable large parallax/camera travel;
- moving content must not block reading;
- target sizes must be adequate;
- canvas-only controls require DOM equivalents;
- contrast must be tested in the actual dark palette;
- analytical distinctions cannot rely on color alone.

## 15. Editorial integrity rule

Do not automatically generate authoritative biblical verdicts from numeric rules.

AI/automation may assist:

- tagging;
- candidate plot/scene extraction;
- character/relationship candidate extraction;
- draft summaries;
- theme/question candidates;
- asset generation;
- consistency checks.

But published interpretive and normative conclusions require editorial review and explicit methodology version.

## 16. Community integrity rule

Never weight user contribution by agreement with editors.

Allowed trust signals concern behavior and contribution quality:

- verified account;
- accepted factual corrections;
- useful/well-reasoned contributions;
- anti-spam history;
- normal activity patterns.

Dissent is not abuse.

## 17. Privacy rule

Do not infer or expose sensitive personal traits from film ratings or dilemma answers.

Moral Mirror and recommendations describe observed site behavior only.

Never output `you are X% biblical` or equivalent spiritual/personality diagnosis.

## 18. Spoiler rule

Spoilers are structured data state, not only UI blur.

Any query/API/page composition must be able to filter:

- story summaries;
- plot beats;
- character arcs;
- relationship arcs;
- themes/claims;
- teaching signals;
- moral events;
- decisions;
- ending/worldview conclusions.

## 19. Evidence rule

A high-level editorial claim should eventually be traceable to structured evidence.

Depending on claim type, prefer chains such as:

```text
narrative claim → scene/ending/craft evidence
relationship claim → relationship events → scenes
teaching signal → recurring pattern / reward / framing / ending
moral claim → scene/event → evidence → principle
```

Avoid untraceable assertions embedded only in prose.

## 20. AI image rule

Generated art is a production asset, not a substitute for design.

For important images, consider:

- depth map;
- masks;
- crop-safe variants;
- dark text-safe variant;
- compression;
- metadata/provenance;
- mobile composition.

Do not animate every generated image the same way.

Do not present invented AI editorial artwork as an authentic movie still.

## 21. Главная

Соблюдай [порядок главной](11-HOMEPAGE-ARCHITECTURE.md). Сначала журнал и видеопролог. Следом обложки ведут в существующие разборы по сценам. Видео без готового разбора допустимо как явно подписанный анонс без действия. Для статей выбирай самостоятельные неподвижные иллюстрации. Портрет имеет свой вход. Визуальный атлас, опрос, большой балл, предмет 3D или один частный фильм не подменяют замысел всего журнала.

## 22. Design review checklist

Before merging a new surface:

- Is the hierarchy clear without motion?
- Is the analysis domain obvious: story, character, relationship, theme, craft, moral or biblical?
- Is red carrying meaning or merely style?
- Is the section calmer than the previous signature moment when appropriate?
- Can a user skip interaction and still understand it?
- Is typography readable at 200% zoom?
- Does touch have an intentional layout?
- Does the effect map to the visual grammar?
- Is there a measured cost budget?

## 23. Schema review checklist

Before merging a migration:

- Does it preserve editorial/community separation?
- Does it allow versions?
- Is identity stable and title-independent?
- Does it support film editions where timestamps matter?
- Can a claim point to evidence?
- Can relationship/theme/message data be queried if the feature needs it?
- Can a community suggestion exist without overwriting editorial truth?
- Does deletion/privacy behavior remain possible?
- Are aggregates separable from raw events?

## 24. Rating review checklist

Before publishing a numeric aggregate:

- Is sample size sufficient?
- Is confidence state shown?
- Is it raw or weighted?
- Can unusual voting distort it?
- Is the aggregation version recorded?
- Are editorial numbers being accidentally averaged with audience numbers?
- Is the precision justified?
- Would prose/category be more honest than a number?

## 25. Documentation rule

Large architectural decisions should update the relevant `/docs` file in the same PR.

If implementation intentionally diverges from these foundations, document:

- what changed;
- why;
- what evidence justified it;
- migration impact;
- version/date.

Do not let code become the only documentation of product philosophy.

## 26. Owner directive: continuous visual craft and real delivery

Adopted from the owner's development instructions of 2026-12-02 and the MOVIE SUPER MAX SOLO W9–W13 acceptance work. Applies to every current and future agent, not just a single conversation or branch.

### 26.0. От замысла к принятому результату

Следуй [Prototype Loop](https://github.com/FedorMilovanov/AuditRepo/blob/main/references/PROTOTYPE_LOOP_PROTOCOL.md). Исторический источник дополнений — [редакция 2dc3c2a2](https://github.com/FedorMilovanov/DeepMovieReview/blob/2dc3c2a21f4fe8bd7c46b802ff77557d45d2454d/docs/09-AGENT-BUILD-RULES.md).

1. Восстанови исходное намерение и последние уточнения владельца. Сними **действующую версию** на нужном адресе. Найди причину за внешним симптомом. Назови одну вещь, которую читатель должен получить. Запиши, какую ценность уже нельзя потерять.
2. Если препятствием служит модель, маршрут, композиция или способ письма, сделай новый целостный вариант этой части. Не замазывай противоречие стилями, дополнительным экраном, вторым состоянием или условием для одного slug. Локальную ошибку с ясной причиной исправляй по месту. Сначала один полный путь на реальном материале. Не переписывай заново рабочий сайт при каждой новой просьбе.
3. Сравни **исходную идею, предыдущий экран и кандидата** на одинаковых данных и в одинаковых условиях. Отдельно оцени направление по смыслу, выразительности, доступности и поведению. Укажи, где стало лучше, где хуже и что осталось непроверенным. Исправь слабое место до переноса приёма на другие экраны.
4. Положительный пример проходит. Отрицательный должен обнаруживать прежнюю ошибку. Проверь соседний случай, обратный переход, другой фильм, мобильную ширину и отключённые эффекты. Отдельно прочти текст без изображения и пройди с изображением без подсказок разработчика.
5. Интегрируй выбранное решение в одну рабочую версию. После интеграции снова открой проблемный маршрут. Не оставляй конкурирующие флаги, две версии чтения одной цели или прототип как случайный публичный вход. Прежние ссылки и полезные исследования сохраняй с проверенным переходом.

Смысловая проверка критична. Если интерфейс по-прежнему вынуждает обвинить себя в слежке за Труманом, замена стиха, иконки и нескольких слов ничего не исправила. Если текст глубокий, но его видно лишь после прохождения показа, самостоятельного портрета ещё нет.

### 26.1. Product outcome, not activity

- Build a distinctive cinematic editorial research experience: visual excellence, intellectual depth, original and interesting analysis, and a coherent reader journey. The website itself is the deliverable. A working interface is the floor, not the artistic goal.
- Prefer one genuinely excellent scene or chapter, integrated end to end, to another collection of shallow laboratories, generic cards, repetitive diagrams or placeholder text. A visual instrument must help the reader discover something that ordinary prose alone would not reveal. Keep meaningful prose and accessible alternatives.
- Develop the existing film evidence and editorial corpus rather than inventing unsupported facts. Connect observations, filmmaking craft, character knowledge, moral and biblical reasoning, alternative readings and limits of evidence. Do not equate more labels, boxes or effects with intelligence.
- Each productive wave should lead to a reviewable product improvement, an integrated fix, or a specific reproducible blocker with an owner and next action. Counts of commits, comments, checks, screenshots and report pages are not quality metrics. A branch, patch, green local run or READY preview is not a shipped release.
- Prefer a short feedback loop: inspect the actual page, make a purposeful improvement, compare before/after, run relevant checks, accept or revise, integrate, show the result. Do not repeatedly rediscover a known defect or audit an audit indefinitely. Stop when the scoped objective is actually accepted; then move to the next valuable improvement.

#### 26.1.1. Фильм определяет форму, читатель — подачу

- Собери авторский иллюстрированный журнал. Простая картина заслуживает ясного разбора. Сложная может потребовать большого портрета, нескольких взглядов, сопоставления сцен и самостоятельного разговора о Писании. Количество заполненных полей не определяет качество чтения.
- Покажи, кто герой и что происходит, прежде чем требовать решения. Различай привлекательность экранного образа, реальные действия героя внутри истории и то, что фильм предлагает одобрить. Если герой боевика выглядит образцовым защитником семьи, проверь, куда он ведёт близких, кто может ему возразить и кому достаётся риск.
- Назови поступок точно. Не смотри свысока на героя, режиссёра и читателя. Связь со своей жизнью возможна без присвоения чужого ответа. См. [примеры и границы](MOVIE-EDITORIAL.md).
- Держи в поле зрения всю цепочку от обложки до возвращения. Не раскрывай редакционный аппарат вместо истории. Каждый используемый факт, подпись, пересказ, альтернативное прочтение, сноска и изображение проходят проверку происхождения и спойлеров.
- Открой результат глазами новичка. Понятно ли, о ком речь, почему это важно и можно ли вернуться к сцене? Проверь, что человеку, уже видевшему фильм, доступен самостоятельный глубокий разбор.

### 26.2. Tests protect invariants, not yesterday's appearance

- Keep functional, security, accessibility, data/evidence, rights, spoiler, performance and publication invariants intact. Existing exact-head release gates remain mandatory; never bypass or weaken them to obtain a green result.
- Distinguish invariant assertions from mutable visual baselines. Typography, composition, spacing, image crops, ornament, colors within the design language, radius, hover and motion can be deliberately improved. Do not treat an old screenshot, CSS value or previous passing design as a veto on improvement.
- For intentional visual evolution, state the purpose, show comparable before/after screenshots, and update the applicable baseline only after the new result is accepted. Protect the owner-approved intent and interaction behavior, not incidental implementation details. Do not silently regress the approved design or update baselines simply to hide a bug.
- During design iteration, prefer fast targeted checks and local headless review; run the full required gate on the exact candidate at the integration/release boundary. Do not add a new gate for every aesthetic choice or trigger expensive duplicate CI/preview builds for every sketch. Classify real release blockers, infrastructure limitations, and optional follow-ups separately.

### 26.3. Visual acceptance is actual visual examination

- Maintain coverage of the real route inventory: home, catalog, article, methodology, making, research instruments, and applicable secondary routes. Keep public, draft/preview and labs distinct. Review complete pages in viewport-sized segments where full-page images hide detail.
- Capture representative desktop, tablet and mobile widths, including narrow 320px and breakpoint boundaries when relevant. Exercise real pointer hover/leave/press, keyboard focus, touch-sized layout, scrolling and horizontal track navigation, open/closed menus and dialogs, animation/crossfade before/during/after, reduced motion and applicable load/error/fallback/spoiler states. Use DPR/zoom and browser combinations relevant to the defect; do not claim emulated zoom or Chromium as native Safari/device evidence.
- Inspect actual screenshots, not merely their existence, file count, DOM rectangles, computed styles, axe or green CI. Review composition, hierarchy, rhythm, readable type, secondary labels, contrast, line length, spacing, alignment, image crop, negative space, edge continuity, radii, clipping, focus rings, shadows and transient artifacts. Use native-size crops and magnification for one-pixel defects. Review interaction quality as motion, not only settled frames.
- Judge the visual craft candidly (strong / adequate / weak / unacceptable) with concrete observations and actionable improvements. Separate aesthetic judgment, reproducible bugs and untested states. Preserve strong decisions; change weak ones. For a meaningful change require actual before/after visuals and a reviewer independent of the author.
- Keep original screenshots and a compact manifest in a durable accessible artifact, identifying exact SHA/build flags, route, state, viewport, DPR/zoom, engine and verdict. Mark NOT REVIEWED / NOT RUN explicitly. Do not claim to have personally reviewed all images based on a montage or another agent's report. Never make an ephemeral /tmp or session URL the sole evidence of acceptance. The final reviewer should inspect the actual key screenshots and all owner-reported defects; delegate broad coverage with explicit attribution.
- Run browsers headlessly and use an isolated worktree/server where possible. Do not take over the owner's visible browser, mouse or desktop for routine testing. Use local production builds for frequent iteration and a single appropriate Preview for shared acceptance; expose an exact-SHA working review address. Do not present a stale Preview as the latest candidate.

### 26.4. Owner observations must survive integration

- Record owner feedback with stable identity, exact wording/intent, screenshot or reproducer, applicable build, responsible implementer and disposition. Repeated feedback raises priority. Link to the existing issue/ledger rather than creating duplicate bureaucratic artifacts.
- Explicitly protect approved choices across merges. A change to an approved owner decision requires an explicit design decision, not an accidental conflict resolution. A found defect remains open until the product fix and comparable visual evidence are accepted; a reduced fixture, agent assertion, or different SHA is not closure.
- Current historical examples (not permanent CSS prescriptions): unwanted thin colored lower-edge leak in the film cover reel, especially on hover at fractional DPR; draft film status “В разработке” belongs in the lower-right caption slot, with title/year at left, not duplicated in left metadata or presented as a false CTA; focus contour must remain fully visible; narrow card geometry and next/previous navigation must not clip or stall. Track their actual disposition in the active integration record. Preserve cinematic cover imagery, smooth intentional motion, clean rounded corners and honest published/draft semantics while fixing them.

### 26.5. Reuse the visual library thoughtfully

- Discover existing art and source packs before drawing more. Inspect the DMR-art-pool-v1 inventory/contact sheets and full-size originals (PR #158 while art-library/ is not present in the integration tree). Read its CATALOG, INTEGRATION and PROVENANCE rules. Revalidate historical reuse claims against current code and assets.
- Prioritize the restrained optical engravings (corner-seal-arc, corner-bracket, corner-caustic-web, quiet header lens), cinematic section plates, selective film grain/halation and meaningful icons/dividers. Use coherent shared primitives, not ornamental clutter pasted on every rectangle. Consider chapter entrances, methodology, evidence features and quiet negative space; do not overwrite approved branding or decorate cinematic card edges indiscriminately.
- Use the library actively through small actual-page visual experiments, not just an inventory. Compare mobile and desktop, readability, focal point, hit testing, forced colors, motion and cost. Choose the better design and integrate only the selected assets. Keep source masters, derivative provenance and the canonical registry; do not bulk copy the pack, publish uncleared material, or pass generated art off as a film frame. If rights remain unverified, use an authorized internal prototype or a documented independently authored alternative.
- Design standards are living documents. A coherent, more beautiful solution can supersede an earlier style after review; never preserve an inferior appearance solely because it is already tested.

### 26.6. Одна линия работы и передача результата

- Проверяй текущую ветку и порядок работы по [AGENTS.md](../AGENTS.md). Сохраняй авторство, полезные исследования и незавершённые изменения. Нет постоянного назначения прежним агентам. Старые роли в отчётах не дают полномочий, не требуют участия других исполнителей и не являются причиной отложить задачу.
- Разделяй создание решения и его проверку. Не объявляй собственную проверку независимой. Если несколько участников уже работают, сверяй границы их задач. Не дублируй реализацию. Сохраняй одну общую версию для интеграции.
- Перед заимствованием из старой ветки посмотри историю и разницу от общей базы. Перенеси конкретный результат с источником. Локально воспроизведи важное поведение. Не заменяй текущую ветку прежним деревом. Отдельный HTML для просмотра не определяет состояние сайта.
- Заверши целую задачу. Передай идентификатор изменения, маршрут, что проверено, известное ограничение, адрес продолжения. Обновляй ту же [дорожную карту](07-ROADMAP.md) без нового отчёта на каждую правку. Слияние, выпуск и проверка живого сайта — отдельные действия.

### 26.7. Защита от возврата старых решений

Одинаковое утверждение может появиться в статье, выбранном отрывке, диалоге, подписи к иллюстрации, запасном тексте и данных по прямой ссылке. Проследи его от источника во все видимые варианты. Проверь открытый и закрытый режимы. Нельзя исправлять одно место, оставляя прежнее обвинение или спойлер в другом. Если изменился смысл, прежняя ссылка не наследуется автоматически.

Для изменения поведения по возможности воспроизведи поломку до правки и покажи исправление после. Проверяй смысловые границы наряду с кодом. Сломанная ссылка, отсутствующий фокус, доступная черновая страница и потерянный ответ проверяются автоматикой. Плавность поворота камеры, качество аргумента и уместность отрывка проверяются при просмотре и чтении. Не фиксируй случайные CSS-значения, точное число сцен или обязательное присутствие спорной цитаты.

После изменения правил синхронизируй затронутые входы, карту и тесты. Выполни `npm run movie:brief` и `npm run movie:check`. Проверка структуры документов не подтверждает качество сайта. При необходимости используй [сценарий проверки](60-AGENT-REVIEW-PROMPT.md) и [порядок продолжения после интеграции](62-POST-MERGE-AGENT-PROMPT.md).
