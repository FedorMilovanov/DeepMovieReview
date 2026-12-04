# SUPER MAX · OCTANT · РАУНД 16

**Роль:** независимый аудитор/советник. Только документы. **Ни один продуктовый файл репозитория не изменён**; веток/PR не создавал; слияний не выполнял.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие:** `docs/119` (`7378c32`) … `ROUND-15` (`5e2876d`, аудит опыта + 3 баттла видения).

**Тема раунда 16 — аудит реализуемости видения раунда 15 кодом и графикой на актуальном стеке.** Заказ владельца: не «карточки с двумя словами», а мощная содержательная база, где есть что читать и исследовать; визуал баттлов — лишь ориентир. Насколько это можно воплотить кодом, графикой, «последним писком» техник?

**Метод:** census зависимостей и техник в `src`, чтение существующих GPU/Motion/View-Transition компонентов, живые скриншоты рабочих labs (`:3111`, `:3313`), измерение глубины контента. Факты — `evidence/round16-feasibility-census.txt`, скриншоты — `evidence/round16-screens/`.

**Главный вердикт:** видение **уже ~на 70% прототипировано в собственных labs продукта** на передовых техниках и опирается на глубокий контентный корпус. Это **не гринфилд-переписывание**, а продвижение/интеграция существующего. Разрыв — не в технологии, а в том, что опыт заперт в `/labs/*` (noindex R&D) и не поднят в канонический путь чтения.

---

## 1. Стек уже несёт всё нужное

`package.json`: **next 16.4.3, react 19.3.1, motion 14.9.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, three 0.187.0, tailwindcss 4.3.3**. То есть DOM-анимация (Motion), GPU/3D (R3F+three) и WebGPU уже в зависимостях — докупать нечего.

Census техник в `src` (файлов): backdrop-filter **5**, blur( **7**, @react-three/fiber **2**, useFrame **2**, Canvas **10**, motion **2**, view-transition **3**, animation-timeline **3**, prefers-reduced-motion **19**, will-change **5**, WebGL **3**. Продукт уже применяет View Transitions, scroll-driven `animation-timeline`, backdrop-blur и широко уважает reduced-motion.

## 2. Передовые компоненты уже в продукте (не теория)

- **`experience/verdict-core.tsx`** — R3F `Canvas` + **`three/webgpu`** (WebGPU-рендер) + `motion` + drei `Float`; `useFrame` с p95-сэмплированием кадров, error-boundary со статическим фолбэком, eventless-manager, freeze по reduced-motion, интеграция с тирами качества. Это готовое GPU-ядро вердикта.
- **`labs/living-frame-depth-mesh.tsx`** — R3F + `three/webgpu`, pointer-driven меш глубины, `inspectDepth`, interval-p95 бенчмарк, замер pointer-latency, error-boundary. Готовый «живой кадр» с глубиной.
- **`film-transition-link.tsx`** — `motion.animateView` + Next `useLinkStatus` + View Transitions; `waitForNavigation` на таймерах (rAF подавлен во время VT update-callback) — **корректная семантика View Transitions**, а не наивная.
- **`labs/six-lenses-lab.tsx`** — 6 линз (STORY/PEOPLE/RELATIONSHIPS/IDEAS/MORAL WORLD/CRAFT) с пространственными аннотациями x/y + target A/B/SPACE/OBJECT и клавиатурной обработкой.
- **`labs/scene-autopsy-lab.tsx`** — улики-якоря x/y + **observation/supports/limitation** + структурированная таблица клейма **ACT/MOTIVE/KNOWLEDGE/PRESSURE** + FEATURED CLAIM.

**Управление качеством** (`lib/experience-quality.ts`): `GraphicsBackend = unknown|webgpu|webgl2|none`, `ExperienceTier = ULTRA|HIGH|MEDIUM|LITE`, бюджеты кадров **ULTRA 22ms / HIGH 26 / MEDIUM 34 / LITE ∞**; `ExperienceQualityProvider` детектит `navigator.gpu`, единая машина состояния motion/capability, лестница деградации. Контракт AGENTS.md: **смысловой контент остаётся в семантическом DOM, GPU — прогрессивное усиление**; Motion владеет DOM-анимацией, R3F — GPU, без перекрытия.

## 3. Labs уже воплощают видение — и ту же философию

Живые доски (HTTP 200 на `:3111`/`:3313`, скриншоты в `evidence/round16-screens/`):

- **six-lenses** (`six-lenses-board.png`): один кинематографичный кадр + hotspot «CHOICE» → структурированная панель чтения (TURN / CHOICE). Интро буквально: *«ONE FRAME. SIX DIFFERENT ANALYTICAL QUESTIONS… without six disconnected cards»* — это и есть ваш упрёк «не 6 разрозненных карточек», уже сформулированный как принцип продукта.
- **scene-autopsy** (`scene-autopsy-board.png`): кадр с пространственными уликами 01–04, панель **OBSERVATION / SUPPORTS / LIMITATION**, полоса якорей (Blocked exit / Concealed letter / Reaction before answer / Closing distance), таблица **ACT / MOTIVE / KNOWLEDGE / PRESSURE** + FEATURED CLAIM. Это **мощная база для чтения и исследования**, не «2 слова». Интро: *«EVIDENCE SHOULD BE INSPECTABLE BEFORE A VERDICT IS PERSUASIVE… Depth, masks and relighting are deliberately absent until this evidence relationship works without [them]»* — semantic-first, эффекты потом.
- **living-frame** (`living-frame-board.png`): depth-кадр 2.39:1 «Trust / Control», кнопки **INSPECT DEPTH** и **RUN ~1.2S BENCHMARK**, варианты A/B/C (GPU vs CSS). Интро: *«DEPTH MUST EARN ITS COST… cheapest treatment… without making reading wait for GPU»*.

Три доски маппятся 1:1 на три баттла раунда 15: карта улик ↔ scene-autopsy, двойная экспозиция ↔ scene-study + living-frame, зал вердикта ↔ six-lenses + verdict-core.

## 4. Контентная база реальна и глубока

Измерено: **`the-truman-show-production.ts` — 8949 слов, 167 source-id, 75691 байт**; статья Трумана — **128 блоков**; записей источников в данных — **225**. Улики несут observation+supports+limitation, клеймы — ACT/MOTIVE/KNOWLEDGE/PRESSURE. «Мощная база, много читать» **уже существует** как данные; экраны видения наполнялись бы ею, а не пустышками. Риск «карточки с 2 словами» — это риск интеграции (не подключить корпус), а не отсутствие корпуса.

## 5. Маппинг: видение → техника → существующий компонент → что достроить

**Баттл 1 «Карта расследования» (пространственный граф улик, блюр фокуса).**
Техника: DOM/SVG-узлы + Motion layout-анимация + `backdrop-filter: blur()` для «остальное в блюре»; каустический GPU-фон — R3F по паттерну `verdict-core`. Семя: `scene-autopsy` (якоря x/y) + dive-«карта». Достроить: радиальная/force-раскладка узлов, focus-bloom выбранного узла, реальные кадры вместо фикстур, навигация с клавиатуры. Усилия: средние. Риск: раскладка/производительность на мобильном → тиры + LITE-фолбэк (статический список улик).

**Баттл 2 «Двойная экспозиция» (одна сцена — два фильма, reveal).**
Техника: Motion `AnimatePresence`/crossfade + `backdrop-filter` blur + View Transitions между позициями знания. Семя: scene-study «одна сцена — два фильма» + спойлер-позиции (уже перепроецируют контент). Достроить: визуальный reveal (передняя панель резкая, призрачная размытая расходится), ползунок знания. Усилия: **низкие — самый реализуемый первый шаг**. Риск: CLS/INP при переходе → гейты раундов 1–14; reduced-motion → мгновенная смена без анимации.

**Баттл 3 «Зал вердикта» (шесть линз → синтез, доказательства стопкой в глубину).**
Техника: R3F depth-меш (`living-frame-depth-mesh`) + Motion + `six-lenses-lab`; GPU-ядро — `verdict-core`. Семя: всё три компонента уже есть. Достроить: композиция «линзы ветвятся в вердикт», стопка доказательств с малой ГРИП, реальный контент вердикта. Усилия: средние. Риск: WebGPU-доступность → webgl2/none-фолбэк уже в машине качества; a11y глубины/фокуса.

## 6. Риски и гейты (честно)

- **Мобильный GPU:** бюджеты 22/26/34ms и LITE-фолбэк уже есть; но реальные замеры на устройстве не делались. GPU — усиление, контент в DOM (контракт).
- **WebGPU-доступность:** детект `navigator.gpu` + лестница webgpu→webgl2→none→LITE уже реализована; Safari/Firefox покрыты фолбэком.
- **Доступность blur/фокуса:** фокус-менеджмент, reduced-motion (19 файлов), скринридер — контент остаётся в DOM; blur не должен прятать смысл от AT.
- **CLS/INP:** переходы reveal/карты обязаны пройти гейты раундов 1–14 (вариант B + HashTarget + label-fix уже проверены).
- **Фикстуры → реальные кадры:** labs используют абстрактные фикстуры; замена на кадры фильма упирается в контракт edition `LOCKED` и права на кадры.
- **Глубина контента:** не выпустить пустые экраны — подключить 8949-словный корпус и клеймы; иначе получится ровно то, чего владелец не хочет.

## 7. Рекомендация

1. **Зафиксировать в `docs/119` слой видения опыта** как требование (раунд 15 §6) и начать **поднимать labs в канонический путь** за тирами качества.
2. **Первый шаг — двойная экспозиция** (баттл 2): наименьшие усилия, опора на готовый scene-study + Motion + View Transitions; замерить CLS/INP и ощущение.
3. **Далее — карта улик** (баттл 1) на scene-autopsy, затем **зал вердикта** (баттл 3) на verdict-core + six-lenses + living-frame.
4. **Контент прежде эффектов:** semantic-first (как уже декларирует scene-autopsy), подключить корпус, затем GPU-усиление.
5. **Не ломать фундамент:** гейты корректности (раунды 1–14) остаются; опыт — слой поверх.

## 8. Честные пробелы

- Labs — R&D (noindex), используют фикстуры, не реальные кадры; продвижение в канон — продуктовое решение владельца.
- Реальные замеры GPU на мобильном/разных браузерах, WebGPU на устройстве, физическое AT — не делались.
- Интеграция не выполнялась; продуктовый код репозитория не изменён; скриншоты — Chromium 1440×900 локально.
- Оценка «~70% прототипировано» — экспертная по наличию компонентов/техник/контента, не измеренная доля готовности.

## 9. Файлы и воспроизведение

- Census: `evidence/round16-feasibility-census.txt`. Скриншоты: `evidence/round16-screens/{lab-six-lenses,lab-living-frame,lab-scene-autopsy,six-lenses-board,scene-autopsy-board,living-frame-board}.png`.
- Воспроизведение: живые `:3111`/`:3313`, маршруты `/labs/six-lenses`, `/labs/living-frame`, `/labs/scene-autopsy` (HTTP 200); census `grep` по `src`; глубина — подсчёт слов/id в `the-truman-show-production.ts`.

---

*OCTANT, раунд 16. Только документы. Аудит реализуемости: видение владельца — это собственное R&D-направление продукта, уже прототипированное в labs на WebGPU/R3F/Motion/View-Transitions/scroll-driven/blur с тирами качества и глубоким корпусом. Разрыв — продвижение и интеграция, не технология. Никаких PASS для непроверенного; мокапы ≠ продукт; локальное ≠ продакшн.*
