# CONVERGENCE — семантический триаж дивергентных файлов

**Агент:** CONVERGENCE (Arena ID `bbad4e61`) · дата: 2026-12-09 · база: `c54249a5` (= PR #176 base = `origin/main`)
**Ветки:** `origin/arena/b698036e-deepmoviereview` (b698), `origin/arena/f834eeb3-deepmoviereview` (f834), `origin/max/152-truman-reading` (m152)
**Вход:** отчёты `scripts/convergence/out/absorbed-state-*.json` (воспроизведены байт-в-байт) — 125 пар «файл×ветка» со статусом `diverged` (68 уникальных путей).

## Метод

1. **Остаток по содержимому:** для каждой пары `diff(ветка → база)`; удаления — уникальные строки ветки (то, чего в базе нет), вставки — что база добавила. Полное поглощение = 0 удалений.
2. **Пробы признаков:** каждый содержательный маркер уникальных строк искался по дереву базы (`git grep`), чтобы отличить «потеряно» от «живёт в другой форме/файле».
3. **Наборы имён тестов:** `test("…")` ветки против базы — если имя есть в базе, покрытие не потеряно.
4. Вердикты: **absorbed** (база ⊇ ветка или содержательно вытеснила), **superseded** (сознательная замена владельца), **transfer** (уникальная ценность — переносить), **mechanical** (механическое состояние), **deep-pass** (вывод отложен, вопрос сформулирован).

## Итог по 125 парам

Эталон чисел — `git diff --numstat <ветка> <база>` (поле 1 = на сколько база впереди, поле 2 = уникальные строки ветки); свод пересобран после того, как первый вариант таблицы был помечен наоборот.

| Вердикт | Пар | Ключевые факты |
|---|---:|---|
| absorbed (полное поглощение: уникальных строк ветки = 0) | 19 | `AGENTS.md` (+5), `next.config.ts` (+7), `assistive-commands.mjs` (+9), `safari-desktop.mjs` (b698 +2 / m152 +6), `run-regression-tests.mjs` (b698 +6 / f834 +3), `film-index-filter.tsx` (m152, +2), `investigation.module.css` (+5), `film-article.css` ×2 (+3), `homepage.css` ×2 (+3), `methodology.css` ×2 (+45), `analysis.css` (f834, +15), `composition.css` (f834, +23), `ios-gesture.test.mjs` (m152, +100), `tsconfig.tests.json` (+6) |
| absorbed (содержательно: уникальные строки — старая форма уже живёт в базе) | ~63 | см. группы ниже |
| superseded (сознательная замена владельца) | ~25 | `page.tsx` ×3 (РЕД.49), `observatory-manifests.ts`/`observatory-artwork.ts` ×2 (GM-02), `layout.tsx`/`page-metadata.ts`/бренд-строки, `film-article-reading.tsx` (b698), `homepage-audit.mjs` ×2 (контракт старой главной), `dive-entry`/`site-footer`/`films/page` и др. |
| transfer (переносить) | 2 + 2 вопроса | см. «Кандидаты на перенос» |
| mechanical | 5 | `package-lock.json` ×2 (143 строки транзитивных версий), `package.json` ×3 (пины `typescript-eslint`/`ffmpeg-static: false`/`minimatch` на месте в базе) |
| deep-pass (вопрос сформулирован) | 9 | `observatory-hero.tsx` ×2, `home/observatory.css` ×2, `reader-regression.mjs`, `reading.css` (f834), `article-view.tsx` (f834), `body.css` ×2 (микро) |

## Группы содержательного поглощения (с доказательствами)

**CI/аудит-конвейер (m152 ci.yml 21, assistive-audit 14/18, accessibility-audit 3, homepage-audit 5, ios-safari-audit 7, ios-xctest-gesture 7, ios-gesture-probe 3, journal-audit 2, native-safari 1, canonical-reader-audit 5, browser-audit 46, reading-quality-audit 32, reader-regression — см. deep-pass):**
- `publish-a11y-evidence.mjs` существует в базе и вызывается из `ci.yml:775–782` (`npm run test:a11y` + `publish-a11y-evidence.mjs a11y-report axe`) — конвейер m152 жив в базе в развитой форме; уникальные строки = старые имена шагов и формы.
- PNG-валидация перенесена в `scripts/lib/simulator-screenshot.mjs` (`PNG_HEADER`, «corrupt PNG, never retry») — лучше, чем было инлайном.
- `assert.deepEqual(proxy.errors, [], "Observer transport…")` → база `ios-xctest-gesture.mjs:331` («Unexpected observer transport errors must remain fatal…» + `observerCancellations`) — усилено.
- Признаки `ITEM_CHOOSER`, `"web content"`, `headingNavigation`, «eight-minute deadline», `cold-anchor`, «cold paragraph landing», `writeHead(502)`, `doesNotMatch(Фиджи|Сильви|…)` — все найдены в базе.

**Формы компонентов (`films/[slug]/page.tsx` 6/7, `spoiler-level-control` 2, `film-article-reading` 2/3, `article-view` 6/14, `dive-entry` 1, `site-footer` 2, `dive/page.tsx` 16):** `Breadcrumbs`, `SpoilerLevelControl` (с новым `ariaLabel`), `FilmArticleReading`, `DiveExperience`, `getDiveMemory`, `дiveDialog::backdrop`, `diveArtifact` — всё в базе; уникальные строки = старые сигнатуры/бренд.

**`spoiler-deep-link-guard.tsx` (19):** уникальная `clearStaleHash` (раскрытие `<details>`-предков + `scrollIntoView` + `replaceState`) **полностью поглощена**: база `syncHashTarget` делает то же и больше (`popstate`, раздельная логика «нет цели → снять хэш»). Verdict: absorbed.

**`hash-target.tsx` (1):** разница — один комментарий (`readerInitialAnchorScript` → `<ReaderInitialAnchor />`). Verdict: absorbed. *(Дефект #174 — безусловный `focusTarget()` — живёт в базе независимо от этой дивергенции; это отдельная точка фикса.)*

**Тесты (`regression.test.ts` 49/28/13, `style-contract.test.mjs` 9/12, `ios-gesture.test.mjs` 1/0, `evidence-reliability.test.ts` 36):**
- Наборы имён: m152 `regression.test.ts` — **0 уникальных имён** (204 ⊂ 289 базы); f834 `evidence-reliability.test.ts` — имена ⊂ базы (база добавила сигнатурные тесты и «unrecorded notice is derived from the record»).
- Уникальные строки = старые бренд-ассерты (`siteName "Глубокие воды"`, regex `deep-waters-emblem`), список claim-id, формы Playwright-гардов (`snapshotTextPaint` в базе отсутствует как функция — гард устарел).

**Данные фильмов (`the-fast-and-the-furious` 2/1, `the-truman-show-canonical` 1/2, `the-truman-show-article` 1, `kitchen-session` 5, `visual-assets` 9/3):** NHTSA-тезис (2 вхождения в базе), `spotlightReadings`-обвязка (2), метка «53:46» (1), alt «Пустой кинозал» (1), `approximate-without-note` (2), `clip-frames` (11) — всё в базе. Уникальные строки = `methodologyVersion: "deepwaters-method-v1"` (база: `working-v0.4` — версия метода эволюционировала), старые alt/бренд. Verdict: absorbed/superseded.

**Стили (body/dive/reading/analysis/catalog/footer/header/responsive/composition/outline/reading-apparatus ×2):** `safe-area-inset`-центрирование, `brandEmblemVideo`, `menuButton`, `readingOutlineTrigger`, breadcrumbs (переехали в `reading-apparatus.css:3–35`) — в базе. Уникальные строки = старые токены/формы под GM-02 и новый бренд. Verdict: absorbed.

**`evidence-audit.ts` (1), `evidence-review.ts` (4), `film-package.ts` (5/2):** «Fields the ledger does not record» и логика `unrecorded = ["reviewer","date"]` переработаны в базе («Derived from the fields below», `missing`-список, `evidence-review.ts:98–104`) — поглощено с усилением.

## Superseded — сознательные замены владельца

| Файл(ы) | Замена | Основание |
|---|---|---|
| `src/app/page.tsx` (993 у f834, 11 у b698/m152) | РЕД.49: «single decisive entrance» — `ObservatoryHero` + `SixLenses` (24 строки), Арх → methodology | комментарий в базе `page.tsx:11–15` |
| `observatory-manifests.ts` (13), `observatory-artwork.ts` (5) | GM-02 caustics-обложка (мастер владельца, sha256 `b5c33165`, пластины r46) | `observatory-artwork.ts` базы; судьба `observatory-*.webp` закреплена `docs/supermax/INTEGRATION-CANDIDATE.md` §I18: «удалять медиа запрещено правилами, поэтому они остаются» |
| `layout.tsx` (13), `page-metadata.ts` (5), `the-truman-show-article` (1), `film-quest-engine` (1), footer (2), `regression.test.ts` бренд-строки | ребрендинг (Caustics/новая идентичность) | `src/data/site-identity.ts`, тесты базы |
| `film-article-reading.tsx` b698 (3) | `readerInitialAnchorScript` → компонент `<ReaderInitialAnchor />` | база: 0/5 вхождений старого/нового имени |
| `tests/regression.test.ts` m152 (13) и др. бренд-ассерты | новая идентичность | имя `deep-waters-emblem` в тестах базы отсутствует (0) |

## Кандидаты на перенос (point-фиксы) — статусы после волны 2026-12-09

1. **Тест «early reader anchor bootstrap runs after load and fonts, but never overrides reader input» (b698 `tests/regression.test.ts`)** — ✅ **перенесён адаптированно** (коммит `8bf031a4`): старый харнесс гонял инлайн-скрипт `readerInitialAnchorScript`, которого больше нет; его намерение (шрифты → тишина → посадка; ввод читателя побеждает; посадка не трогает фокус) закрыто причинными тестами реальной логики `installReaderInitialAnchor`/`installHashTarget` в `tests/regression.test.ts`.
2. **Тест «both article return links use the selected spoiler level; making is separate» (f834 `tests/regression.test.ts`)** — ❌ **отклонён как superseded**: база слила статью в страницу фильма (роут `/films/[slug]/article` исчез из аудит-роутов), отдельных «обратных ссылок» статьи больше нет; `withSpoilerQuery` сохраняется в живых ссылках (якори опор), making — отдельный роут (его проверка в тесте была про то же, что делает база).
3. **`videoAvailable`-защита (b698/m152 `observatory-artwork.ts`)** — ✅ **перенесён** (коммит `388bca9c`): guard адаптирован под модель GM-02 (проверка существования mp4-цикла); причинный тест гоняет реальную функцию во временном дереве; мутант без guard краснеет.
4. **`formatSignatureDate` (f834 `article-view.tsx`)** — ✅ **перенесён** (коммит `985c7897`): вопрос «переименована ли функция» закрыт — в базе эквивалента не было (production-view `formatDate` — только страница making); строка подписи «редакция REV · дата / черновик · REV» возвращена в byline статьи; форматтер живёт в `src/lib/presentation-labels.ts`.

## Deep-pass (следующая волна — вопросы сформулированы)

**Итог deep-pass 2026-12-09 (волна 3): все 9 позиций закрыты вердиктами.**

| Файл | Уникальных строк | Вердикт | Доказательства |
|---|---:|---|---|
| `src/components/home/observatory-hero.tsx` (b698 62, m152 65) | 127 | superseded, паритет функций подтверждён | в GM-02-герое базы есть `saveData`/`constrained` (5), `reducedMotion` (4), `SeamlessLoop` (3), `onError` (3), pause (6), `dataSaver` (3); уникальное — классы старого героя (`observatoryVideo/Pause/Water/Suspension`) |
| `src/styles/home/observatory.css` (99 ×2) | 198 | superseded без потерь состояний | селекторы уникальных строк — лексика старого героя; выжившие классы стилизованы в базе: `.observatoryPicture img` (16/32/90), `.observatoryHero h1/em` (43–45), `.observatoryCta/.observatoryRead` (34 строки, включая `:hover`); forced-colors решён базой удалением эффекта (стр. 69) |
| `scripts/reader-regression.mjs` (b698 70) | 70 | absorbed; 2 формы сценариев superseded архитектурой; 1 заметка | блок подсчёта кадров жив (17 фигур, эволюция подписей), disclosures/evidence-basis/corrections/FilmPlotHub в базе (3–7 вхождений); проверки `/article`-возвратов и порядка spoiler-bar устарели (статья слита в страницу фильма); сценарий `articleSupportSingle` исчез вместе с UI (класс не рендерится ни в базе, ни в b698 — в стилях остался мёртвый CSS) |
| `src/styles/article/reading.css` (f834 191) | 191 | absorbed (переезд + эволюция) | breadcrumbs-блок переехал в `reading-apparatus.css` **со всеми состояниями** (`:focus-visible` стр. 36, `[aria-current]` стр. 41); `articleVerdict/Context/Grid`, `articleSupport`, `articleSceneStill`, `articleContextSources` — рендерятся и стилизуются в базе; `articleSupportSingle`/`articleAnalysis` — не рендерятся (мёртвый CSS в обеих версиях) |
| `src/components/film-article/article-view.tsx` (f834 186) | 186 | absorbed; 1 перенос выполнен | символы (`articleTimelineBasis` 7, `articleVerdictCore` 3, `sessionInvite` 11, `contextSourcesById` 7, `describeMeasurement` 12) в базе; `formatSignatureDate` перенесён (`985c7897`); обратные ссылки — см. перенос №2 (superseded архитектурой) |
| `src/styles/article/body.css` (4 ×2) | 8 | superseded | фикс коллизии Oswald-строк на телефонах невостребован: заголовки базы — Georgia (`reading-apparatus.css:244`, `line-height:1.16`, `text-wrap:balance`), ведущий дисплейного шрифта токенизирован (`--leading-display`, `body.css:122`) |
| `package-lock.json` (143 ×2) | 286 | mechanical | база владеет зависимостями (`npm ci --engine-strict` → 0 vulnerabilities) |

*Граница: runtime-приёмка внешнего вида (SEXTANT) остаётся за владельцем — здесь только статические/кодовые доказательства.*

## Проверено и отвергнуто (кратко)

- `assistive-commands.mjs` — **полностью поглощено** (уникальных строк ветки 0; база впереди на 9 строк развития): логика Guidepup `type()` без посимвольных ожиданий в базе (`scripts/lib/assistive-commands.mjs:79–85`, `capture: false` + отдельный `capture()`), проба `ITEM_CHOOSER` — в базе.
- `safari-desktop.mjs` (база впереди +2/+6), `run-regression-tests.mjs` (+6/+3), `tsconfig.tests.json` (+6), `AGENTS.md` (+5) — **полностью поглощено** (уникальных строк ветки 0).
- `assistive-audit.mjs` «web content selection» (m152 18) — `reader.type("web content")` есть в базе (проба `'"web content"'` → 1 файл).
- `ios-gesture.test.mjs` (1) — импорт `nativeBaselineHtml` отсутствует в базе вместе с самой функцией (0 вхождений) — гард устарел.

## Границы честности

- Выводы по поглощению сделаны по пробам признаков и наборам имён тестов, а не построчным чтением всех 125 диффов; deep-pass-строки выше — это именно то, что осталось непроверенным по содержимому.
- Runtime-поведение в браузере не проверялось (среда без браузеров); все выводы — статические/по коду.
- Синтаксис: `tsc`/`lint`/`npm test` прогонялись на `c6065be5` (526 тестов, 0 fail); переносы из списка выше должны пройти те же гейты отдельными коммитами.

## Волны W07–W13 (issue #152) — делегирование и верификация (2026-12-09)

Волны W07–W12 — MOVIE MAX SOLO-пакеты (точные спеки в #152). Восстановление ведёт **INTEGRITY MAX (2140d2bd) в PR #179** (канон + спойлер-контроль + аудит-§12–14); дублировать не стал — верифицировал их дерево (`031690ee`) своими инструментами. Итог (комментарий #179 issuecomment-7540932185):

- **W10 (Гласс: 7 треков = 3+4, Powaqqatsi/Anima Mundi/Mishima)** — подтверждён, консистентно 4 файла ✓; **W11 («О глупости» — «Nach zehn Jahren» 1942–43, до ареста)** — подтверждён, 4 места ✓.
- **W12** — не применён (fingers@506/689, nursery-«Колыбель», 2× tone:repair — дословно как в base; согласуется с их заголовком: W12 вне их области).
- **W08** — placements `fingers` не исправлены; блок `truman-ev-fingers` (свадебное фото) расходится с первичным описанием W08 («рука с кнопкой в подвале») — вынесено на арбитрацию, сам кадры не смотрел.
- **W07** — по footprint не найден (master-windows.ts без дельты; целевые фразы п.1.6/«Христоф» отсутствуют в обоих деревьях) — рекомендована построчная сверка чек-листа интегратором.

Следующий шаг: добить №4 волны переноса? — нет, волна закрыта (4/4); следующий шаг = ре-верификация #174-фиксов на финальном head после возможных мержей + ответ INTEGRITY MAX по арбитрации fingers.
