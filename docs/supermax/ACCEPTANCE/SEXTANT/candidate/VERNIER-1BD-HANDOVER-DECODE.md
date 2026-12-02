# SEXTANT 46 · VERNIER `1bdee41`: outline handover, degraded lens, still decode

**Область.** Независимый witness source SHA `1bdee41ca7f5f03280e1fb3dc5c567e87a04119e`, не интеграционный IRIS `b5b9dae` и не полная приёмка W8. Чистый `git archive`, Node 24.22.3, `npm ci`, production build `OpZskx7R9iHhHan1iLWeB`, `DMR_PREVIEW_CONTENT_ENABLED=true`, `DMR_SITE_INDEXING_ENABLED=false`; Chromium 153.0.8010.0/Playwright 1.64.1. Предыдущий контроль `ee5a2fd` — отдельная чистая production сборка `svRnqUKMbDUz9sryB-dRn`. Все задержки и испорченные байты искусственные. Доказательства: `baseline/vernier-1bd-handover/`; probes: `harness/probes/outline-handover-{focus,intent}.mjs`, `outline-hydrated-navigation.mjs`, `vernier-degraded-lens-access.mjs`, `corrupt-stills-proxy.mjs`, `vernier-reading-still-race.mjs`.

## 1. Handover сохраняет активный fallback focus, но не учитывает завершённый Enter

- При задержке внешних scripts 7 s, после **программного** фокуса первой ссылки fallback и реального Tab на вторую (`#truman-article-machine`) новый hydrated outline сохраняет фокус этой ссылки; следующий реальный Tab — `#truman-article-cast`, 4/4 (390×844 и 1440×900, по 2 прогона). Прежняя потеря на BODY у `ee5a2fd` в том же сценарии больше не воспроизведена. Это узкий успех, не полная проверка всей клавиатурной/AT-матрицы.
- Контроль намерения: до hydration клик по h1 либо программный фокус другой ссылки очищают сохранённый href; на 10.5 s outline закрыт и новый focus сохранён, каждый сценарий 4/4.
- Другой сценарий: после того же Tab нажать **Enter на fallback-ссылке** около 5.5 s. Hash меняется на `#truman-article-machine`, focus сразу BODY. Когда приходит JS, `1bdee41` снова открывает outline и возвращает focus на уже активированную ссылку 4/4; следующий Tab уходит в третий пункт outline 4/4. Скрин `intent-activate-link-10500.png`: панель закрывает значительную часть статьи в мобильном viewport. Целевой блок остаётся около 173px/194px от верха, однако открытая панель накладывается на него. Сравнение `ee5a2fd` в идентичном сценарии: BODY и закрытый panel после hydration 4/4, следующий Tab вне outline 4/4. Это конкретная регрессия завершённого намерения относительно старой сборки, но старый BODY сам по себе не является идеальным focus management.
- Нормальная уже гидратированная клавиатурная навигация на `1bdee41` (программно focus trigger, реальные Enter/Tab/Tab/Enter): целевой H2 `truman-article-machine-title` получает фокус, panel закрывается 4/4. Таким образом возврат в панель — не общий нормальный путь. `tab-415{6,7}-{390,1440}.jsonl` содержат отдельные повторы с последующим Tab; snapshots — дискретные, не continuous trace.

## 2. Degraded lens всё ещё не считается pass

Узкий повтор на `1bdee41`: pending script, одна опора «День 10 909», `/article` и `/evidence`, 390 — 2/2 открытый **nonmodal** fallback с пустым именем Chromium AX dialog, focus вне dialog; Escape закрывает. Normal controls 2/2 modal, именованные, focus внутри, Escape закрывает. `lens-*-390.jsonl`. Это не замена прежней 24-контекстной матрице `ee5a2fd`, не touch/реальный AT и не все уровни спойлеров. См. решение владельца #161: нужен согласованный реальный href/degraded action, не ещё один конкурирующий state machine.

## 3. Исправленный exact audit обнаруживает быстрый corrupt HTTP 200; ограничение pending

Запущен **неизменённый** `scripts/reading-quality-audit.mjs` из `1bdee41`, sha256 `bf18704bb0e95302e35aa86a58de38055daf393e0fbc8f5d351c54442271a94a`, против одного production build:

| Сеть | completed / PASS / FAIL | exit | Содержание |
|---|---:|---:|---|
| Прямой :4157, настоящие файлы | true / 23 / 0 | 0 | контроль |
| Reverse proxy :4158, все `/film-stills/**` отвечают 200 и 37 синтетическими повреждёнными байтами | true / 7 / 16 | 1 | все 16 failures: `completed images failed to decode`; HTTP errors 0 |

Именно изменённая проверка теперь детектирует fast corruption в этой паре, в отличие от старой слепоты; proxy — мутация сети, не ошибка production ассетов. JSON `revision`/`worktreeDirty` относятся к **cwd SEXTANT** (`83e345a` и грязное дерево), не к server SHA: происхождение server обеспечено архивом/BUILD_ID, а не этими полями. Артефакты PDF/скриншоты гейта здесь отдельно не оценивались.

Дополнительный изолированный probe на реальном lazy `truman-rain-750.avif` использует извлечённые **дословно** `observe()` и image predicate из того же audit (hash в metadata `reading-still-race.jsonl`), но моделирует lifecycle, **не выполняет полный audit**. Fast 50ms corrupt 200: quiet ~834–867ms, `complete=true`, naturalWidth=0 и URL в списке broken 2/2. Задержанный 2500ms corrupt 200: quiet ~796–900ms, `complete=false`, broken=[] 4/4; при close после quiet 2/2 ошибка ещё не видна; при дополнительном удержании 3s 2/2 image становится complete/naturalWidth=0 и попадает в список. `observe` исключает тип `image` из drain, predicate исключает незавершённые картинки: задержанный ответ может пропасть за границей lifecycle. Сам факт доставки после уже закрытого контекста не утверждается; route callback завершался после закрытия и не является доказательством браузерного response. Этот синтетический случай не доказывает full audit false green, но демонстрирует узкую неполноту проверки.

## Границы и рекомендации

Признать положительные улучшения, но не выдавать их за integrated PASS или полное исправление input-wins/decode. Перед переносом проверить более широкий спектр реальной клавиатуры, no-JS/abort/empty/pending/+7/+11, touch, spoiler levels и настоящие AT; для Enter до hydration сохранить завершённую навигацию/heading focus и не открывать панель вопреки действию. Для image gate отделить реально начатые ресурсы от неинициированных lazy, дождаться или явно классифицировать начатые/ограниченные по времени, с paired negative controls; не вешать проверку на бесконечно ленивые запросы. Никаких product writes, merge/deploy либо закрытия #161 в этом цикле.
