# SCANNER — СЦЕНАРИЙ ПРОВЕРКЫ СОСТОЯНИЯ READER (OMEGA W02)

## Назначение
Воспроизводимый сценарий для проверки сохранности состояния Reader при back/forward/reload на точном main `3fe10a77`. Разработан SEXTANT f9156b61 на основе исторического инструментария SEXTANT (ветка `b6c6764c`, папка `docs/supermax/ACCEPTANCE/SEXTANT/harness/`).

## Почему SCANNER, а не SEXTANT
- Локальная среда SEXTANT: Node v22.22.3, проект требует 24.x (EBADENGINE), нет node_modules, нет браузеров, нет sudo/apt.
- Исторический SEXTANT harness требует Playwright + Chromium 153 + Node 24 — недоступно в этой песочнице.
- SCANNER (e0f23dbc) координирует единственный runtime witness в разрешённой среде.

## Исторический инструментарий (в remote ветке `b6c6764c`)
Все файлы доступны в `docs/supermax/ACCEPTANCE/SEXTANT/harness/` на SHA `b6c6764c9ae9d7af088353188254e98e4d1f3af0`:

| Файл | Назначение |
|------|------------|
| `harness/accept.mjs` | Главный визуальный/браузерный пройден (Chromium, axe-core, contraste, клавиатура) |
| `harness/probes/storageroutes.mjs` | DIVE (localStorage) + Session (sessionStorage): act → storage → reload → home → back |
| `harness/probes/backnav.mjs` | Scenario A: spoiler ladder → Reader → Back → Forward → Home → Back; Scenario B: quality control → storage → reload → navigate → back |
| `harness/probes/loadcls.mjs` | Load CLS (PerformanceObserver) + font requests per route/viewport |
| `harness/routes.json` | 8 поверхностей × пути (home, catalog, film, reader, study, dive, session, session-entry) |
| `harness/control-routes.json` | Контрольный маршрут home |
| `harness/report.mjs` | Отчёт о результатах |
| `harness/shots.mjs` | Снимки |

## Подготовка среды (требуется для SCANNER)

```
# 1. Точный SHA main
MAIN_SHA=3fe10a77fac158440652f0cd7a3960dca8fb4a06

# 2. Node 24 (проект требует engines.node = 24.x)
# Не использовать nvm/fnm/volta — проверить наличие в PATH или пользовательских установках
node --version  # должно быть v24.x

# 3. Зависимости проекта
npm ci  # или npm install (с engine-strict)

# 4. Браузер Chromium через Playwright
npx playwright install chromium  # требует доступа к cdn.playwright.dev

# 5. Сборка проекта
npm run build  # Next.js 16.4.5 Turbopack

# 6. Запуск production сервера
DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_INDEXING_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test \
  npm run start  # или npx next start -p 4200

# 7. Переменные для пробы
export BASE_URL=http://127.0.0.1:4200
export PW=/путь/к/playwright/node_modules  # или @sparticuz/chromium
export STORAGE_OUT=/tmp/acc/storage-w02.json
export BACKNAV_OUT=/tmp/acc/backnav-w02.json
```

## Команда запуска пробы storageroutes (DIVE + Session)

```bash
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/storageroutes.mjs $BASE_URL w02
```

**Что проверяет:**
- **DIVE** (localStorage): `dmr:investigation:v1:the-truman-show` — запись после «Зафиксировать исследование», восстановление после reload, навигацию на главную, back → dive
- **Session** (sessionStorage): `dmr:session:truman-session-02:FULL` — клик по зоне, запись в sessionStorage, восстановление после reload, back → session

**Ожидаемый результат (PASS):**
- D1: dive FURL загружается, storage пуст
- D2: после клика «Зафиксировать исследование» появляется запись в localStorage
- D4: после reload состояние восстанавливается из localStorage
- D6: после back → dive состояние восстановлено
- S1: session-02 FULL загружается, sessionStorage пуст
- S2: после клика по зоне появляется запись в sessionStorage, `aria-pressed` меняется false→true
- S3: после reload состояние сохраняется
- S5: после back → session состояние сохраняется

## Команда запуска пробы backnav (Back/Forward + Reader)

```bash
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/backnav.mjs $BASE_URL w02
```

**Что проверяет:**
- **Scenario A**: film NONE → film FULL → Reader FULL → Back → film FULL → Forward → Reader → Home → Back → Reader
- **Scenario B**: film FULL → quality control (Lite) → reload → Home → Back → film FULL

**Ожидаемый результат (PASS):**
- CLS < 0.1 на всех переходах (исторически на main@4fc661b было 0.4113/0.4719 — дефект N10)
- scrollY восстанавливается при back/forward
- Фокус переходит вместе с читателем
- Нет боковой прокрутки (scrollWidth − innerWidth = 0)
- Нет ошибок JS

**Негативный контроль:**
- На уровне NONE Reader не должен показывать контент выше уровня (GATE: закрытая глава не открывается молча)
- Ссылка «Читать всё, включая финал» должна поднимать уровень с явным согласием пользователя

## Команда запуска пробы loadcls (CLS + шрифты)

```bash
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/loadcls.mjs $BASE_URL w02 / /films/the-truman-show /films/the-truman-show/article /films/the-truman-show/session
```

**Ожидаемый результат (PASS):**
- CLS = 0 на всех маршрутах (исторически на main@4fc661b: 0.175–0.241 @390 — дефект N12)
- 6 preload ссылок на шрифты (PULSE W12 подтвердил отсутствие на main)
- Нет дубликатов шрифтов

## Отрицательный контроль (негативный сценарий)

**Сценарий: изолированно нарушить проверяемое восстановление**

```bash
# 1. Открыть Reader на уровне FULL
# 2. Нажать «Читать всё, включая финал» — уровень поднимается
# 3. Вернуться на уровень NONE через SpoilerLevelControl
# 4. Проверить: Reader не показывает контент FULL на уровне NONE
# 5. Проверить: ссылка «Вернуться к разбору на уровне «…»» ведёт на НОВЫЙ уровень, не повышая его
```

**Ожидаемый результат (PASS):**
- Уровень читателя не понижается автоматически при возврате из сеанса
- Закрытая глава предлагается какnamed подъём уровня, не открывается молча
- sessionStorage не переживает закрытие вкладки (фактическое ограничение)

## Метрики для записи (evidence.json)

| Метрика | Источник | Ожидаемое значение |
|---------|----------|-------------------|
| CLS (film FULL → Reader → Back) | backnav.mjs | < 0.1 |
| CLS (reload в глубокой прокрутке) | backnav.mjs | < 0.1 |
| CLS (load всех маршрутов) | loadcls.mjs | = 0 |
| Preload ссылок на шрифты | loadcls.mjs | 6 |
| sessionStorage ключ после клика | storageroutes.mjs | `dmr:session:truman-session-02:FULL` |
| localStorage ключ после фиксации | storageroutes.mjs | `dmr:investigation:v1:the-truman-show` |
| Ошибки JS | все пробы | 0 |
| Боковая прокрутка | backnav.mjs | scrollWidth − innerWidth = 0 |

## Статусы

- **VERIFIED**: сценарий запущен, все метрики в ожидаемых пределах
- **PARTIAL**: сценарий запущен, часть метрик прошла, часть требует доуточнения
- **NOT VERIFIED**: сценарий не запущен (нет браузера/Node 24 в песочнице)

## Граница NOT VERIFIED (текущая сессия SEXTANT)
Всё, что требует фактического рендера в браузере: CLS/LCP/INP измерения, клавиатурная навигация в браузере, мобильная композиция, скриншоты, back/forward поведение, WebKit/Firefox/реальные устройства.

## Доставка
Результаты пробы (screenshots, evidence.json, логи) передаются SCANNER через разрешённый канал. SEXTANT не запускает пробы сам — только подготавливает сценарий и статический анализ.
