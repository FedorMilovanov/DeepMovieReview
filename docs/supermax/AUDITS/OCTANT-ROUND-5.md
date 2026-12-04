# SUPER MAX · OCTANT · РАУНД 5

**Роль:** независимый аудитор/советник. Только документы. Продуктовый код, тесты и зависимости в репозитории не изменены; интеграционных веток не создавал; чужие отчёты не правил. Все мутации — **только** в `/tmp`-worktree, откачены, worktree проверен на чистоту.

**Дата:** 2026-11-30. **Ветка отчёта:** `arena/070bf537-deepmoviereview` (от `main` `4fc661b`). **Предыдущие раунды:** `docs/119` (`7378c32`), `CANDIDATES/OCTANT.md` (`5a1408b`), `AUDITS/OCTANT-ROUND-2.md` (`31127a7`), `ROUND-3` (`08608ce`), `ROUND-4` (`1f30eaa`).

**Тема раунда 5 — безопасность релиза и zero-loss.**
1. **Zero-loss консолидация** GM-03 (спойлеры) + GM-04 (сеансы) → ENG: доказано, что ни один защитный тест не потерян.
2. **Mutation-матрица** расширена на 3 guard релиза (спойлеры, edition FSM →LOCKED, DRAFT-until-lock).
3. **Lint-гейт кандидата** (строгий eslint+oxlint) — ранее не проверялся локально.
4. **N10 количественно** — Core Web Vitals CLS на deep-link.

**Главные выводы.**
- Консолидация ENG **без потерь**: regression ENG = **объединение** GM-03 (170 тестов) + GM-04 (сеанс), 184 теста; spoiler- и investigation-контракты **идентичны** источникам; 5/6 сеансовых компонентов идентичны; добавлены только улучшения.
- Все 3 guard **реальны**: удаление каждого роняет выделенный тест; откат → зелёный.
- Кандидат **проходит** строгий lint-гейт (0 warnings / 0 errors).
- **N10 — deep-link-специфичный CLS**: plain-загрузка статьи good (0.04/0.01), deep-link **poor** (0.29/0.51 кандидат; 0.26/0.55 ENG), общий и предсуществующий.

---

## 1. Объекты, среда, метод

| Объект | SHA | Как проверялся |
|---|---|---|
| ENG | `d820fae` (`b698036e`) | сервер `:3414`, мутации в `/tmp/wt-eng` |
| Кандидат | `d51648b`×`a273cd0` | сервер `:3111`, lint, CLS |
| GM-03 (спойлеры) | `46ec183` (`9c1101dc`) | git-сравнение с ENG (не собирался) |
| GM-04 (сеансы) | `6380bc3` (`71aa156e`) | git-сравнение с ENG (не собирался) |

**Метод:** zero-loss — `git diff`/`comm` по множествам имён тестов и компонентов; mutation — правка guard в `/tmp`, компиляция `tsc -p tsconfig.tests.json`, прогон `node --require scripts/test-path-alias.cjs --test`, откат, повторная проверка; lint — `npm run lint`; CLS — `PerformanceObserver('layout-shift')` (без `hadRecentInput`), осадка 3 s. Chromium 153.0.8010.0, headless. Сырые доказательства — `evidence/round5-*`.

**Оговорка.** Chromium ≠ WebKit/Firefox/физическое AT; локальное ≠ продакшн. CLS измерен в headless Chromium; INP/LCP не измерялись.

---

## 2. Zero-loss консолидация GM-03 + GM-04 → ENG

Доказательство: `round5-zero-loss-consolidation.txt`.

**Риск был реален.** GM-03 `46ec183` и GM-04 `6380bc3` — **не** git-предки ENG `d820fae` (`git merge-base --is-ancestor` = NO для обоих; только `7fa9c6b` — предок). Консолидация была **ручной ре-имплементацией**, не merge — значит, потеря защитных тестов была возможна.

**Проверка множеств тестов:**

| Артефакт | GM-03 | GM-04 | ENG | Потери |
|---|---|---|---|---|
| `spoiler-contract.test.ts` | есть | — | **идентичен GM-03** (diff 0) | нет |
| `investigation-contract.test.ts` | есть | есть | **идентичен GM-03** (diff 0) | нет |
| `regression.test.ts` (имена тестов) | 170 | сеанс | **184** | **нет** |

- `comm -23` (имена GM-03, отсутствующие в ENG) = **пусто**.
- `comm -23` (имена GM-04, отсутствующие в ENG) = **пусто**.
- Сеансовые утверждения regression: **92 == 92** (GM-04 == ENG).
- ⇒ regression ENG — **надмножество (объединение)** GM-03 + GM-04: 170 + 14 сеансовых = 184.

**Компоненты и реализация:**
- Сеансовые компоненты GM-04 vs ENG: `session-threshold/gate/plate/vantage/invitation` и `session-screen` — **diff 0** (идентичны); `session-experience` — единственное изменение `<HashTarget settleScroll={false}/>` → `<HashTarget/>` (фокус-онли ремонт).
- `spoilers.ts` GM-03 vs ENG — единственное изменение: **добавление** карты `SPOILER_LEVEL_NAMES` + `spoilerLevelName()` («одно имя уровня в гейте и статье — одно обещание»); ядро `canRevealSpoiler`/`SPOILER_RANK` не тронуто.

**Вывод: ZERO-LOSS.** Каждый защитный тест GM-03 и GM-04 сохранён в ENG; добавлены только улучшения (фокус-онли HashTarget, единая карта имён уровней). Это прямо подтверждает цель владельца «zero-loss release» для крупнейшей консолидации.

**Линия ремонта фокуса:** GM-04 ввёл HashTarget (с пропом `settleScroll`), ENG упростил до фокус-онли, в кандидате HashTarget **нет** → P4 приносит ремонт (раунд 3).

---

## 3. Mutation-матрица защит релиза (3 guard)

Доказательство: `round5-mutation-matrix.txt`. Все мутации в `/tmp/wt-eng`, откачены, `.test-build` удалён, worktree git-clean.

| Guard | Мутация | Набор | Поймано | Откат |
|---|---|---|---|---|
| **Спойлер-монотонность** | `canRevealSpoiler → true` (утечка всех при NONE) | spoiler-contract, 6 | **3 FAIL** | 6/6 |
| **Edition FSM →LOCKED** | `if (research && edition.state==="LOCKED")` → `if (false && …)` | regression, 184 | **1 FAIL** | 184/184 |
| **DRAFT-until-lock** | `if (research && scene.verificationState==="VERIFIED")` → `if (false && …)` | regression, 184 | **1 FAIL** | 184/184 |

**Поймано выделенными тестами:**
- Спойлеры: «NONE projection hides suffix, never a hole»; «evidence with MAJOR level does not leak into NONE visibleEvidence»; «removing gate would be caught — simulated broken projection leaks».
- FSM: «research tier is rejected once the edition is LOCKED».
- DRAFT: «research-tier scenes must stay DRAFT until the master is locked».

**Вывод:** guard спойлеров, edition FSM (LOCKED) и DRAFT-until-lock **каждый защищён тестом, который падает при удалении guard**. Не зелёный театр. Независимо воспроизведена заявка ENG-handoff «3 PASS/3 FAIL» и матрица расширена на integrity-гейты релиза.

---

## 4. Lint-гейт кандидата

Доказательство: `round5-candidate-lint.txt`.

`npm run lint` = `eslint . --max-warnings=0 && oxlint --config .oxlintrc.json --deny-warnings .` — строгий гейт (ноль предупреждений). CI гоняет именно его (`.github/workflows/ci.yml:92`).

**Кандидат `d51648b`×`a273cd0`: PASS, exit 0.** eslint: 0 warnings / 0 errors; oxlint: «Found 0 warnings and 0 errors. Finished in 645ms on 246 files with 16 rules using 2 threads». Ранее этот гейт не проверялся локально — теперь подтверждён зелёным на собранном кандидате (включая разрешение 8 конфликтов слияния).

---

## 5. N10 количественно — deep-link CLS (Core Web Vitals)

Доказательство: `round5-cls-scores.json`, `round5-cls-attribution.json`.

Полосы Core Web Vitals: **< 0.1 good**, 0.1–0.25 needs improvement, **> 0.25 poor**.

| Маршрут | CLS 1440 | CLS 390 | Полоса |
|---|---|---|---|
| Homepage | **0** | **0.0001** | good |
| Кандидат, статья **plain** (без якоря) | **0.0414** | **0.0099** | good |
| Кандидат, статья **deep-link** `#truman-article-method` | **0.2893** | **0.5079** | **poor** |
| ENG, статья **deep-link** | **0.264** | **0.5545** | **poor** |

**Атрибуция уточнена:**
- **N10 — deep-link-специфичный.** Plain-загрузка статьи имеет good CLS (0.04/0.01); всплеск возникает **только** при загрузке с `#anchor`.
- **Общий кандидат + ENG** (0.29/0.51 против 0.26/0.55) — предсуществующий, не порождён слиянием (подтверждает геометрический замер раунда 3: сдвиг 502 px на обоих).
- Крупнейший layout-shift entry: 0.2624 (desktop) / 0.498 (mobile) на ~600–740 ms — осадка макета после скролла к якорю.

**Механизм.** `readerInitialAnchorScript` скроллит к якорю на `load`+`fonts.ready`, затем контент над якорем сжимается (~502 px, вероятно font-swap) → крупный layout-shift. Фокус-онли HashTarget **намеренно не владеет скроллом** (не возвращает тягу назад) и потому CLS не лечит.

**Направление исправления (отдельный CLS-тикет, не P4):** резерв места над якорями / `scroll-margin` / metric-override шрифтов / стабилизация макета до скролла к якорю — **без** возврата владения скроллом (иначе вернётся дефект тяги назад). Приоритет — mobile (0.51 poor).

---

## 6. Что НЕ проверено (честные пробелы)

- Firefox/WebKit, нативные iOS/VoiceOver/NVDA, полный Lighthouse (**INP/LCP не измерялись** — только CLS через PerformanceObserver), калибровка rendered-contrast, продакшн после деплоя.
- Mutation-матрица = **3 guard**, не исчерпывающая: publish-gate «published requires LOCKED», article-integrity, прочие состояния FSM (`TARGET_ONLY`, `MASTER_IDENTIFIED`) не мутировались.
- Zero-loss проверен по **множеству имён тестов + diff компонентов**; runtime GM-03/GM-04 отдельно не собирался (runtime ENG проверен в раунде 3). Уникальные **идеи** GM-03/GM-04 вне тестов/компонентов не инвентаризированы исчерпывающе.
- CLS измерен в headless Chromium; реальные условия шрифтовой сети/устройства могут отличаться; замеры — одна осадка 3 s, не усреднение по прогонам.
- Lint проверен на кандидате; на BRAND/REGE/GM-02/ENG отдельно не запускался.

---

## 7. Воспроизведение

```bash
export PATH=/home/user/tools/package/bin:$PATH
# zero-loss (git-сравнение, без сборки):
G3=origin/arena/9c1101dc-deepmoviereview; G4=origin/arena/71aa156e-deepmoviereview; E=origin/arena/b698036e-deepmoviereview
diff <(git show $G3:tests/spoiler-contract.test.ts) <(git show $E:tests/spoiler-contract.test.ts)   # 0
git show $G3:tests/regression.test.ts | grep -oE 'test\("[^"]+"' | sort > /tmp/g3.txt
git show $E:tests/regression.test.ts  | grep -oE 'test\("[^"]+"' | sort > /tmp/e.txt
comm -23 /tmp/g3.txt /tmp/e.txt   # пусто = ни один тест GM-03 не потерян
# mutation (вне репо, откатить): /tmp/wt-eng, правка guard, tsc -p tsconfig.tests.json,
node --require scripts/test-path-alias.cjs --test .test-build/tests/regression.test.js
# lint: cd /tmp/wt-supermax && npm run lint   # exit 0
# CLS: PerformanceObserver('layout-shift') в Playwright, см. round5-cls-*.json
```

**Файлы доказательств (`evidence/`):** `round5-zero-loss-consolidation.txt`, `round5-mutation-matrix.txt`, `round5-candidate-lint.txt`, `round5-cls-scores.json`, `round5-cls-attribution.json`.

---

## 8. Рекомендации (приоритет)

1. **Zero-loss подтверждён** → консолидацию ENG можно интегрировать (P4) **без потери тестов**; сохранить объединённый regression (184). Линия ремонта фокуса (GM-04 → ENG → P4) подтверждена.
2. **Mutation-матрица подтверждает guard'ы** → защитным тестам спойлеров/FSM/DRAFT можно доверять; расширить матрицу на publish-gate и article-integrity в следующем проходе.
3. **Lint зелёный** → кандидат проходит CI lint-гейт; разрешение 8 конфликтов не внесло lint-регрессий.
4. **N10 → отдельный CLS-тикет** (стабилизация макета deep-link), приоритет mobile (0.51 poor); **не** чинить владением скроллом (вернётся тяга назад). Plain-загрузка уже good — проблема только в якорном входе.
5. **Порядок релиза без изменений:** #156 → #157 (AXE-1/AXE-2/N8 + N11) → P2 (N2+N3) → P3 → P4 → P5–P9; родной гейт после каждого пакета на точном SHA.
6. **Не принимать локальный зелёный за продакшн-приёмку.** Финал — на развёрнутом кандидате, в Firefox/WebKit, с физическим AT и полным Lighthouse (INP/LCP).

---

*OCTANT, раунд 5. Только документы. Точные SHA, сырые доказательства, честные пробелы. Мутации — вне репо, откачены. Никаких PASS для непроверенного; локальное ≠ продакшн; каждый дефект атрибутирован владельцу.*
