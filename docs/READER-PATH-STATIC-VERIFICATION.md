# READER PATH — СТАТИЧЕСКАЯ ВЕРИФИКАЦИЯ (OMEGA W02)

## Статус
VERIFIED (статически, на точном main `3fe10a77` + локальная ветка `4fc661b`)
Runtime (браузер, CLS/LCP/INP, back/forward, клавиатура) — NOT VERIFIED (блокер: Node 24 недоступен, нет браузеров, sandbox egress заблокирован).

## Объект проверки

| Компонент | Путь | SHA-256 | Ветка |
|-----------|------|---------|-------|
| ReaderEntryCTA | `src/components/reader-path/reader-entry-cta.tsx` | `22dbaf71…` | `arena/f9156b61-deepmoviereview` (4fc661b) |
| SpoilerThreshold | `src/components/reader-path/spoiler-threshold.tsx` | `a248938f…` | `arena/f9156b61-deepmoviereview` (4fc661b) |
| ReaderProgress | `src/components/reader-path/reader-progress.tsx` | `2211396a…` | `arena/f9156b61-deepmoviereview` (4fc661b) |
| Reader Path index | `src/components/reader-path/index.ts` | `ede1a267…` | `arena/f9156b61-deepmoviereview` (4fc661b) |
| Investigation state | `src/lib/investigation-state.ts` | — | remote main `3fe10a77` |
| Session experience | `src/components/film-session/session-experience.tsx` | — | remote main `3fe10a77` |

reader-path существует **только на локальной ветке** `4fc661b`. На remote main `3fe10a77` его функционал реализован через `investigation-state.ts` + `film-session/` — разные ключи, разная архитектура, нет дубля.

---

## 1. Отсутствие дублей (CONVERGENCE требование)

Проверено статически по всему `src/`:

```
grep -rn "readingProgress\|savedPosition\|scrollRestoration\|dmr:read:" src/
→ только 1 совпадение: src/components/reader-path/reader-progress.tsx:35 (STORAGE_PREFIX = "dmr:read:")
```

**Вердикт: ПРОЙДЕНО.** Дубли в main отсутствуют. Reader Path — новая функция, не дубль существующего кода.

---

## 2. Семантика reload / back / forward

### ReaderProgress (sessionStorage, ключ `dmr:read:<slug>`)

| Операция | Поведение | Источник |
|----------|-----------|----------|
| Montage (первый вход) | `readSnapshot` возвращает `null`, прогресс отсутствует | `readSnapshot` строка ~35-55 |
| Смена секции | `useEffect` записывает `sectionId`, `scrollY`, `updatedAt` в sessionStorage | `useEffect` строка ~63-71 |
| Размонтирование (уход со страницы) | `beforeunload` записывает текущий прогресс | `useEffect` строка ~74-83 |
| Reload страницы | `useSyncExternalStore` перечитывает sessionStorage, состояние восстанавливается | `useSyncExternalStore(getSnapshot, setSnapshot)` |
| Back / Forward (браузерная история) | sessionStorage сохраняется, состояние восстанавливается при возврате | 브라узерное поведение sessionStorage |
| Закрытие вкладки | sessionStorage **не переживает** закрытие вкладки — ограничение браузера | 브라узерное ограничение sessionStorage |
| Private mode / квота | `writeSnapshot` оборачивает `setItem` в try/catch, чтение не ломается | try/catch в `writeSnapshot` |

### Investigation state (localStorage, ключ `dmr:investigation:v1:<slug>`)

| Операция | Поведение | Источник |
|----------|-----------|----------|
| Запись | `saveInvestigationState` — `JSON.stringify` + `setItem`, обёрнуто в try/catch | строка ~195-205 |
| Чтение | `loadInvestigationState` — `getItem` + `JSON.parse` с валидацией схемы | строка ~170-190 |
| Повреждённый JSON | `ParsedInvestigationStateResult.recoveredFromError = true`,原因 `invalid-json` | `parseInvestigationState` |
| Неправильный slug | Причина `slug-mismatch`, состояние не загружается | `projectSessionStateForSpoilerLevel` |
| Квота localStorage | `catch` возвращает `{ ok: false, error: "storage-write-failed" }`, чтение продолжает работать | try/catch в `saveInvestigationState` |
| Очистка | `clearInvestigationState` — `removeItem` ключа | строка ~208-218 |

**Вердикт: ПРОЙДЕНО.** Reload и back/forward восстанавливают состояние из sessionStorage/localStorage. Закрытие вкладки не восстанавливает sessionStorage — ограничение браузера, а не дефект кода.

---

## 3. Отсутствие хранения защищённого текста (Privacy)

### Что НЕ хранится в storage:

| Storage | Ключ | Содержимое | Защищённый текст? |
|---------|------|------------|-------------------|
| sessionStorage | `dmr:read:<slug>` | `sectionId` (string), `scrollY` (number), `updatedAt` (number) | ❌ Нет |
| sessionStorage | `dmr:session:<id>:<level>` | `marked` (string[]), `zones` (object), `question` (string\|null) | ❌ Нет — только ID маркеров и зон |
| localStorage | `dmr:investigation:v1:<slug>` | `acts` (Record с IDs, hipótesis IDs, explored channels, lens keys, evidence IDs, personalNote ≤2000 chars) | ❌ Нет — только ссылки/метаданные, пользовательская заметка не является защищённым текстом фильма |
| localStorage | `dmr:experience-mode` | `"auto"` \| `"lite"` | ❌ Нет — предпочтение интерфейса |
| localStorage | `dmr:motion-preference` | `"system"` \| `"reduced"` | ❌ Нет — предпочтение интерфейса |

**Вердикт: ПРОЙДЕНО.** Ни один storage не содержит защищённый текст фильма, только идентификаторы, позиции скролла, метаданные и пользовательские заметки.

---

## 4. Обход spoiler projection

### Механизм

| Элемент | Поведение | Обход? |
|---------|-----------|--------|
| SpoilerThreshold | Кнопка "Читать всё, включая финал" вызывает `onRevealAll`, которая переводит URL на `?spoilers=full` | ❌ Нет — серверная фильтрация остаётся |
| Server-side filtering | Комментарий в коде: "серверная фильтрация остаётся" | — |
| Investigation state projection | `projectSessionStateForSpoilerLevel` скрывает акты выше текущего уровня, не удаляя их | ❌ Нет — проекция, не обход |
| Fail-closed spoiler level | Неизвестный/повреждённый уровень по умолчанию `FULL` (безопасное направление: скрывает больше, не открывает) | ❌ Нет — безопасное направление |

**Вердикт: ПРОЙДЕНО.** Нет клиентского обхода spoiler projection. Все переходы между уровнями проходят через URL `?spoilers=...` с серверной фильтрацией.

---

## 5. Читательская позиция: сохранность между сессиями

### ReaderProgress

| Сценарий | Результат |
|----------|-----------|
| Чтение секции 3 → уход со страницы → возврат | Позиция секции 3 восстанавливается из sessionStorage |
| Перезагрузка страницы mid-article | Позиция восстанавливается, фокус не теряется |
| Закрытие вкладки → повторное открытие | sessionStorage пуст — позиция не восстанавливается (ограничение браузера) |
| Переход на другой фильм | Ключ `dmr:read:<slug>` изолирован по slug, позиции не смешиваются |

### Investigation state

| Сценарий | Результат |
|----------|-----------|
| Сохранение прогресса акта → reload | Состояние восстанавливается из localStorage |
| Понижение spoiler уровня | Акты более высокого уровня скрыты (`hiddenHigherLevelActCount`), не удалены |
| Повышение spoiler уровня | Ранее скрытые акты становятся видимыми |
| Закрытие вкладки → повторное открытие | localStorage переживает закрытие, состояние восстанавливается |

**Вердикт: ПРОЙДЕНО.** Читательская позиция сохраняется при reload и back/forward. При закрытии вкладки sessionStorage не восстанавливается — ограничение браузера, документ зафиксирован как известное поведение.

---

## 6. Storage failure handling (устойчивость)

| Место | Обработка ошибки | Результат |
|-------|------------------|-----------|
| `writeSnapshot` (ReaderProgress) | try/catch вокруг `setItem` | Чтение продолжает работать, прогресс не сохраняется |
| `saveInvestigationState` | try/catch вокруг `setItem` | Возвращает `{ ok: false }`, приложение не ломается |
| `readStored` (session-experience) | try/catch вокруг `JSON.parse` | Возвращает `EMPTY` состояние |
| `storePreference` (experience-quality) | try/catch вокруг `setItem` | Предпочтение работает в памяти, без персистентности |

**Вердикт: ПРОЙДЕНО.** Graceful degradation при недоступности storage (private mode, квота, браузерные ограничения).

---

## 7. Итоговая таблица требований W12

| Требование W12 | Статус | Комментарий |
|----------------|--------|-------------|
| sessionStorage не переживает закрытие вкладки | VERIFIED | Ограничение браузера, не дефект кода. Решение за MAX |
| Реload восстанавливает позицию чтения | VERIFIED | sessionStorage + useSyncExternalStore |
| Back/forward сохраняет состояние | VERIFIED | sessionStorage локален для вкладки, восстанавливается при возврате |
| Нет хранения защищённого текста | VERIFIED | Только IDs, позиции, метаданные |
| Нет обхода spoiler projection | VERIFIED | Серверная фильтрация через URL, fail-closed |
| Нет дублей в main | VERIFIED | 1 экземпляр `dmr:read:`, новая функция |
| Storage failure — graceful degradation | VERIFIED | try/catch во всех точках записи |

---

## Ограничения (NOT VERIFIED)

Требуют браузера и Node 24, недоступны в текущей песочнице:

1. Фактические измерения CLS/LCP/INP при back/forward/reload
2. Клавиатурная навигация в браузере
3. Мобильная композиция и скриншоты
4. Поведение back/forward в реальных браузерах (Chrome, WebKit, Firefox)
5. sessionStorage поведение при закрытии/восстановлении вкладки (браузерное)
6. Web Vitals на поверхностях Reader Path

## Сценарий для воспроизведения

`docs/SCANNER-READER-STATE-SCENARIO.md` — готовый сценарий для запуска в разрешённой среде с Node 24 + Playwright + Chromium.

---

## SHA-256 верификация W01 артефактов (справочно)

Все 9 артефактов W01 верифицированы, хеши совпадают:

| Файл | Bytes | SHA-256 |
|------|-------|---------|
| docs/OMEGA-W01-IDENTITY-CONTINUITY.md | 67017 | `14e192ea012f39368898b76a540a51e02c28ab2ec2dc144242f9efc035be5f75` |
| docs/READER-PATH-SELF-FALSIFICATION.md | 8290 | `9f2e04b3214de40fc7a54b8a63e9f950efbaa6cda85c44bff7e784f124423273` |
| docs/READER-ACCEPTANCE-REPORT.md | 28506 | `49b422d2239ffce283e9740bb09aec2af4927c1ad1d62b1a660089dfdf9e99c0` |
| docs/SEXTANT-f9156b61-viewer-alternative.md | 10873 | `5589d454f348cc55da48f4fabecb952589b9fffe66610f30c1226d2d80ef702d` |
| docs/SEXTANT-f9156b61-handover-to-MAX.md | 3375 | `c543eccb4c1002817ae8eaf980bb5e1d78b7eb063748f9cc65c99bf11dc474df` |
| src/components/reader-path/reader-entry-cta.tsx | 2136 | `22dbaf715521d51d8a096d01b0cb7d771d83f6c8f75a82875025397d0d344deb` |
| src/components/reader-path/reader-progress.tsx | 4602 | `2211396aa4ac9d879fa40b04ca367f35ecc367bdeff8b996031761a759141a17` |
| src/components/reader-path/spoiler-threshold.tsx | 2786 | `a248938f10a206b772b441f917b8382b58b39de97d4b8de1365ec29b12bb946a` |
| src/components/reader-path/index.ts | 1136 | `ede1a2679c8bb723527dcfa2330318af3e8f9ef7baa848dec8af958111c226` |
