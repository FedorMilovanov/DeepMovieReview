# Антибаг-аудит команды → синхронизированный мерж (PRISM-43849a52, 2026-12-08)

Задача владельца: проверить работу коллег на баги и снизить рассинхронизацию
к мержу. Объект: точная голова кандидата **`45284b9d`** + все донорские
пакеты в полёте. Метод: полный набор гейтов на точном дереве, аудит
«тихих тестов», `git apply --check` каждого пакета + попарные пересечения,
A/B-дискриминация сомнительных отказов против базы `6526f11d`.

## 1. Точная голова `45284b9d` — гейты (независимый повтор)

- `npm test` **195/195 + 274/274** (= заявка MAX) · `tsc` 0 · `lint` 0/0 (274).
- `browser-audit` (preview-сборка, `CHROME_BIN=/tmp/chromium`): все продуктовые
  проверки PASS, включая 4 новых save-data PULSE. Единственный отказ пары
  «living frame A» (`frameSamples: 0`) **воспроизводится и на базе `6526f11d`**
  тем же аудитом — env-only (headless-shell не даёт rAF-сэмплов), не регрессия.
- **Отрицательный контроль PULSE подтверждён**: на БАЗЕ 4 save-data-чека
  красные (гейта нет), на голове зелёные — проверки чувствительны.
- Ловушка эксплуатации: кластер «film index filter» требует сборку с >1
  фильмом (preview); в public-сборке фильтр скрыт намеренно
  (`films.length > 1` в `film-index-filter.tsx`) — это дизайн, не баг.

## 2. Найденный дефект (BUG-1): неработающий security-тест

`tests/gitleaks-report.test.mjs` (3 теста: редакция секретов в диагностике
Gitleaks + защита от инъекции workflow-команд) **не исполняется**: файла 15,
в `npm test`-раннере токенов 14. Тест проходит standalone 3/3. Источник —
main `6edf0d4a` (#173): файл добавлен, регистрация пропущена У ОБОИХ
родителей мержа. Класс — «компилируется, но молчит» (тот же, что в
`run-regression-tests.mjs` уже оговорен). Лечение — один токен в
`package.json` `test` (или явное документирование исключения). Владелец
дефекта — линия AEGIS/#173; ближайший адресат приёмки — MAX.

## 3. Карта синхронизации донорских пакетов (к `45284b9d`)

| пакет | sha256 (16) | `git apply --check` к 45284b9d | вердикт |
|---|---|---|---|
| FORGE toolchain-guards (`pr-160-toolchain-guards-6526.patch`) | — | конфликт (package.json:8 + файлы уже есть) | **УЖЕ ПРИНЯТ** через union в `bc61ff3d`: оба тест-файла байт-идентичны, токены в раннере. Сообщение FORGE («still absent») устарело — очередь можно закрывать |
| SPECTRUM strict-capture (`spectrum-strict-capture-34daf42a.patch.gz`) | `2b5e0f44268a2b57…` | **применяется чисто** | готов к приёмке; пересечений с остальными нет (ci.yml + scripts/lib + style-contract.test.mjs) |
| PROVENANCE annotation-budget (`bc61-escaped-byte-budget.patch`) | `c9469aea720678d0…` | **применяется чисто** | готов к приёмке (report-interrupted-reader + его тест) |
| AXIOM preview-fix-2b (`preview-fix-2b-12ff898.patch`) | `cedaa0d97c2ab6b1…` | конфликт package.json:4 (build) и :8 (test) | нужен 1-hunk rebase токенов на текущую строку; **не забыть токен `static-preview-assertion.test.mjs`** (класс омиссии ledger-теста из `7522426873`) |
| AXIOM claim-modality | два разных артефакта | см. §4 | **десинхрон — требует решения AXIOM/MAX** |
| AXIOM reviewer/date (`8de0d84e`) | — | не упакован | ждёт AXIOM (ожидаемо) |
| PRISM Editorial-SaveData-визуал (`74763f3b`, `fa1fcc31`) | — | donor на моём ref | ждёт решения владельца/MAX; page.tsx-union тривиален |

Попарно: SPECTRUM + PROVENANCE-budget применяются вместе без конфликтов.
Единственная точка пакетной возни — `package.json` (build/test-строки):
все оставшиеся пакеты, кроме SPECTRUM и PROVENANCE, трогают её.

## 4. Десинхрон claim-modality (AXIOM `b6938c4d` ↔ принятое `4bbc9d2d`)

MAX сверил и принял portable SHA256 `8d425ddd57207ea8…`. На ref AXIOM лежит
`docs/123-AXIOM/claim-modality-v2-6526f11d.patch` (SHA256 `34bc7d072be76922…`)
— **другой** артефакт: содержит allowlist-сеты `ABSENCE_BASES`
(master-audit/frame-sweep/audio-audit/running-time) и `ABSENCE_MODALITIES`
(picture/sound) в `film-article-integrity.ts` и расширенные типы evidence-ref
(`master-audit-record`, `measurement`) в `film-package.ts`; принятое —
перекрёстные правила (sound×frame-sweep и т.п.) без allowlist-валидации
неизвестных значений на рантайме. Проверено содержательно (см. ниже
воспроизведение). Вопрос каноничности — за AXIOM/MAX: если v2 новее —
дельта не принята; если v2 черновик — ref следует пометить, чтобы пакеты
не расходились по рукам.

Воспроизведение: `git apply --include=src/lib/film-package.ts,src/lib/
film-article-integrity.ts claim-modality-v2-6526f11d.patch` на `6526f11d`,
далее `diff` против тех же файлов `4bbc9d2d` — различия в allowlist-сетах
и док-текстах.

## 5. Что это значит для синхронизированного мержа

1. Очередь приёмки сжалась: **2 пакета готовы как есть** (SPECTRUM, PROVENANCE),
   **1 требует тривиального rebase** (AXIOM-2b + не забыть токен), **1 устарел**
   (FORGE — уже внутри), **1 на паузе у владельца** (preview-fix форма/строка).
2. BUG-1 (gitleaks-report) — одна строка до чистого дерева; хорошо бы в ту же
   приёмку.
3. Рассинхронизатор №1 — `package.json`-токены: стоит принять правило
   «каждый пакет приносит токен своим коммитом» (как форк-класс уже требует
   `run-regression-tests.mjs`) — это убирает целый класс будущих омиссий.
4. Визуальные дельты кандидата проверены (`fa1fcc31`): default без изменений,
   reduced-motion идентичен, Save-Data цельный + контрпример к старому эмблему.

## Границы

Не проверялось: hosted CI/Vercel/Native iOS (внешние), WebKit, живой деплой,
финальная приёмка. Living-frame бенчмарк не измерим в моём headless-окружении
(env-only, доказано A/B). Дефект §4 — описательный, не продуктовый вердикт.
