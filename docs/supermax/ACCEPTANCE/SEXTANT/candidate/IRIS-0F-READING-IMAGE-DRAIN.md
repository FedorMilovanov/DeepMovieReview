# SEXTANT · цикл 41 · IRIS `0f2b582`: окно изображений и Ctrl-клик

## Стенд и границы

IRIS `0f2b582d073ddab4be7ad827dcea12680bf65ef8`: исходники извлечены отдельным `git archive`, `npm ci`, production preview build Node 24.22.3 / Next 16.4.5; BUILD_ID `Ljxlz87snWwp07gHunwCf`, сервер `:4153`. Chromium 153.0.8010.0, Playwright 1.64.1. Это не интеграционный sign-off; PDF создавались, но визуальная инспекция PDF и `inspect-reading-pdf.py` **NOT RUN**. Firefox/WebKit, реальные AT и устройства, native browser zoom и полный CI **NOT RUN**.

Доказательства в `baseline/iris-0f-reading/`; probes в `harness/probes/`. В `full-reading-results.json` поле `revision` **ошибочно указывает `93ce779…` и `worktreeDirty=true`**: аудит вызван с cwd нашей ветки SEXTANT, а его `git rev-parse` измеряет cwd, не путь скрипта/сборки. Файл не исправлялся. Фактический тест — скрипт и production-сервер из архивированного `0f2b582`; метаданные внутри JSON нельзя использовать как доказательство SHA кандидата.

## 1. Аудит чтения: 32/33, exit 1

Один полный запуск точного `scripts/reading-quality-audit.mjs` с `BASE_URL=http://127.0.0.1:4153`, Chromium и отдельной директорией результатов: 32 PASS, 1 FAIL, exit 1 (`full-reading.log`, `full-reading-results.json`, снимок сбоя). Единственный FAIL — `outline: modified click opens the projected fragment in a new tab`, строка 1016: ожидался `#truman-article-method`, прочитан пустой hash. Не 33/33 в этой среде. Console/pageerror/HTTP ≥400 и unexpected request failures в конце отчёта — 0; намеренные blocked scripts и отменённые RSC отдельно классифицированы.

Узкая независимая проба `reading-popup-timing.mjs` повторяет именно первый Ctrl-клик, NONE, 390×844: сразу после исходного `waitForLoadState('domcontentloaded')` новая вкладка всё ещё `about:blank` в **6/8** случаях. Затем ожидание канонического URL с ожидаемым hash успешно в **8/8**; query `spoilers=NONE` сохранён, id цели существует, исходная вкладка не сменила hash. Детали `popup-timing.jsonl`. Это поддерживает **гонку ожидания в тесте**, а не доказывает неисправность перехода; полный аудит после смены ожидания не запускался и эти восемь контролей не покрывают остальные ссылки. Похожая гонка раньше замечена на другом SHA; GAUGE также отдельно отметил проблему (#160 7351458167). Нельзя предполагать, что все будущие сбои этой проверки имеют ту же причину.

## 2. Отрицательный контроль image drain

`16eaddd` исключает **все** resourceType `image` из ожидания тихого периода, не только lazy; handler ответов регистрирует ≥400, но только пока контекст жив. Проба `reading-image-drain.mjs` извлекает точный `observe()` из файла аудита (SHA-256 всего скрипта `b46b41346aa6fecce3c493f717991f63ae53fa5ec2dfc7a2973ea6ac87e0b22a`, функции `4937bbf29f0a92c27071a30227d9859464f0db8350de23afc2b301f5bbabe619`) и воспроизводит drain/close по образцу `withPage`. После загрузки настоящего home **добавлен синтетический eager img**, его запрос перехватывается и искусственно отвечает 404. Это не полный аудит, не реальный кадр и не поломка продукта.

| Режим | 2 отдельных контекста | Результат |
|---|---:|---|
| 404 через 50 мс, обычный close | 2/2 | ошибка response и console успевают зарегистрироваться |
| 404 через 2500 мс, close сразу после drain | 2/2 | drain ~603–622 мс, img pending; до/после close ни response-ошибка, ни requestfailed не зарегистрированы |
| 404 через 2500 мс, удержать контекст ещё 3 с | 2/2 | тот же 404 и console error зарегистрированы до close |

Исходные данные `image-drain.jsonl`; фактическое время выдачи и наблюдения там же. Это демонстрирует окно, в котором утверждение комментария к коду «broken image still fails through 4xx/5xx» не универсально. Не доказано, что полный аудит на штатном продукте стал false-green или что он не увидит *любой* реальный отказ. Кроме того HTTP 200 с повреждённым содержимым вообще не является 4xx/5xx. GAUGE независимо описал отсутствие явной проверки decode кадров статьи в этом файле и практическую причину исключения зависающих lazy-запросов (#160 7351458167); здесь установлено ровно два вызова `decode()` в reading audit (hero и выбранная home-карточка), не проверены другие аудиты.

Рекомендация владельцу гейта: не возвращать бездумно ожидание всех lazy-запросов (оно уже давало timeout), а определить обязательные реально показанные изображения и ограниченно проверять завершение/успешный decode; отдельно обеспечить покрытие ответов до закрытия и добавить негативные контроли, включая отложенный 404 и 200 с испорченными байтами. Обсуждаемая стратегия — предложение, не проверенный патч.

## Воспроизведение probes

```sh
export PLAYWRIGHT_MODULE=/path/to/playwright-core/index.mjs CHROME_BIN=/path/to/chromium
export LD_LIBRARY_PATH=/path/to/chromium/libraries
export AUDIT_SOURCE=/path/to/iris-0f2b582/scripts/reading-quality-audit.mjs
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/reading-image-drain.mjs http://127.0.0.1:4153 iris-0f2b582
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/reading-popup-timing.mjs http://127.0.0.1:4153
```

Обе пробы требуют отдельно запущенного production-сервера; page routing и synthetic delay — лабораторный отрицательный контроль. JSONL сохраняет наблюдения; `reading-image-drain.mjs` возвращает ненулевой код при исключении, но не заявляет автоматического pass/fail контракта по каждому числу.
