# Эксперимент NEXUS: идентичность исходников доказательства

Срез: PR #160 `028b84a1e767afef3801af060cf0a6187a0fbeba`; базовое дерево этой ветки `6edf0d4a2052202238e9779010a1452893c24b39`. Это самостоятельный negative control, не приёмка PR и не утверждение об ошибке штатного CI.

## Проблема

`scripts/accessibility-audit.mjs` кандидата присваивает полю `revision` результат `git rev-parse HEAD` из текущего каталога. Git поднимается к родительскому репозиторию. Это не подтверждает идентичность измеряемого source/build, не замечает незакоммиченный overlay и не привязывает HTTP-сервер к исходникам аудита.

## Воспроизведено

В изолированный каталог `.arena/candidate` внутри данного checkout выгружен `git archive` SHA кандидата; установлены зависимости с Node 24.23.0/npm 11.21.3 и собрана production-сборка с preview ON и indexing OFF. Запуск `A11Y_BROWSERS=invalid node scripts/accessibility-audit.mjs` ожидаемо вернул код 1 и 0 scans, но в созданном `a11y-report/summary.json` поле `revision` указывало **родительский** `6edf0d4...`, а не `028b84a...`. Это отказавший контроль, не ложный PASS аудита и не доказательство ошибки clean GitHub Actions checkout. Самостоятельно запущенные семь тестов `tests/axe-audit-budget.test.mjs` на том же кандидате прошли, но к идентичности исходников они не относятся.

Попытка настоящего Chromium-аудита: установленный из npm Chromium 158 не запустился из-за отсутствия системных `libnspr4.so` и `libnss3.so`; 0 scans, код 1. Никакой браузерный PASS не заявляется. Production-сборка успешно стартовала локально. Отсутствует проверка на реальном устройстве и hosted deployment.

## Предложенный узкий защитный механизм

`scripts/evidence-source-identity.mjs` — отдельный прототип: требует полный ожидаемый SHA, настоящий корень Git-checkout, совпадающий HEAD и чистые отслеживаемые/неигнорируемые неотслеживаемые файлы. Использование:

```sh
node scripts/evidence-source-identity.mjs /path/to/checkout FULL_40_CHARACTER_SHA
node --test tests/evidence-source-identity.test.mjs
```

Тест самостоятельно создаёт временный Git-репозиторий и подтверждает clean positive, mismatch, вложенный каталог (у исходного `git rev-parse` он наследует SHA), dirty tracked overlay, untracked файл и некорректный SHA. Для архива проверка намеренно отказывает, а не подменяет SHA родительским; проверенная отдельная provenance-манифестация для архивов здесь не реализована.

**Граница:** прототип проверяет только рабочее дерево в момент вызова. Он не хеширует игнорируемые файлы, зависимости, конфигурацию, собранный артефакт или работающий сервер; не препятствует изменению после вызова. Поэтому clean исходник НЕ доказывает, что Next-сервер обслуживает сборку из него. Для полного решения требуется отдельная неизменяемая идентичность сборки и проверка её связи с процессом и средой; это отдельный контракт, не заявленный этой работой. Прототип не подключён к CI кандидата; перенос и решения о политике приёмки — за существующими владельцами.

## Вторая волна: цепочка и браузерный witness

Проверены актуальные четыре инструкции AuditRepo, в том числе ресурсная политика, и код `scripts/lib/evidence-publisher.mjs`, `scripts/lib/evidence-transfer.mjs`, `scripts/publish-a11y-evidence.mjs` на `028b84a1`. Дополнительного готового механизма связывания Next build с конкретным обслуживающим процессом в исследованных скриптах не найдено. Транспорт уже содержит revision/check-head, gzip, SHA-256, проверку чанков и read-back. Это ценная защита транспортируемых байтов; она не доказывает, что правильный сервер создал измерение.

После изучения Arena browser-readiness Chromium **153.0.8010.0** запущен с пакетом системных библиотек из изолированного npm-инструментария на Debian 12. Это исправляет ограничение предыдущего прохода. Созданы чистый архив исходников `028b84a1`, production build (`DMR_PREVIEW_CONTENT_ENABLED=true`, indexing false, синтетический URL) и локальный Next. При 390×844 браузер открыл `/`: 200, видимый `main`, HTML содержит Next BUILD_ID. Второй локальный синтетический сервер на другом порту воспроизвёл те же HTML-байты: оба ответа имели SHA-256 `cc5c48dd5d698332a07b820eeacbcd740370f626058d303e106982b8ec50afbf`, тот же BUILD_ID и title, но разные screenshot hashes (у replay не было действительных ресурсов). Следовательно, совпадение HTML/BUILD_ID/title не является доказательством правильного сервера или полного runtime. Порты и HTML-реконструкция — локальный отрицательный контроль, не live deployment.

Другой реальный контроль: после сборки во временном дереве добавлен комментарий в `src/app/page.tsx`; SHA исходного файла изменился, а HTML работавшего production сервера остался `cc5c48dd...`. Исходный файл затем восстановлен. Это демонстрирует независимость текущего source от уже построенного dist; не указывает на дефект компилятора.

`tests/evidence-integrity-negative-controls.test.mjs` на существующем transport показывает: изменение chunk после создания receipt и неверный ожидаемый SHA отвергаются; подмена картинки до создания receipt с новым корректным hash проходит — транспорт не предназначен проверять достоверность захвата. Синтетический payload с несовпадающими внутренними image bytes и image hash тоже декодируется: штатный publisher сам считает hash читаемых файлов, поэтому этот контроль не доказывает наличие повреждённого штатного отчёта. Передано владельцам для решения, нужна ли отдельная валидация этого поля.

Воспроизведение browser-контроля при наличии своей сборки и Chromium/Playwright:

```sh
CHROME_BIN=/path/to/chromium node scripts/evidence-runtime-replay-probe.mjs /path/to/candidate http://127.0.0.1:PORT/
node --test tests/evidence-source-identity.test.mjs tests/evidence-bindings.test.mjs tests/evidence-integrity-negative-controls.test.mjs
```

## Прототип проверки границ, а не новая сертификация

`scripts/lib/evidence-bindings.mjs` — локальный эксперимент без новых файлов-манифестов и без интеграции в CI. `fingerprintInventory` хеширует **только явно переданные** пути и запрещает symlink/path escape. `validateEvidenceBindings` проверяет согласованность уже полученных отдельных наблюдений: исходные inputs до/после build и после аудита; artifact сразу после build, при запуске и после аудита; независимый process witness и совпадение origin браузера с origin принадлежащего процесса; screenshot при захвате и при публикации. Certification mode требует точного clean SHA; research mode допускает архивы и overlays с их содержательной идентичностью, но не превращает их в release evidence. Тесты содержат контролируемые мутации для каждого сравнения, старого артефакта, другой двери/порта, неправильного SHA, отсутствующей записи, изменённой картинки и разрешённого research overlay.

**Важно:** функция лишь сравнивает переданные значения, не получает их сама. Согласованный ложный набор значений её обманет. Не проверены полнота inventories, dependency tree и окружения, переменные и секреты, build cache, атомарность snapshot, подтверждение владельца порта/процесса ОС, capture/browser/сервер на протяжении всего прогона, trust runner, hosted/live и внешняя независимая приёмка. Сервер или proxy способен имитировать BUILD_ID, а статический хеш скриншота не доказывает его происхождение. Поэтому прототип **не является архитектурно завершённым или безопасным release gate**. Для законченного решения интегратор должен выбрать существующую авторитетную цепочку запуска и добавить сбор независимых witnesses в неё, без дублирующего publisher; очистить связанные гонки и затем повторно проверить точный HEAD. Исследовательские прогоны нужно сохранять с честно указанным режимом, а не запрещать или выдавать за сертификацию.

## Третья волна: минимальное исправление после merge #160

Состояние: #160 merged в `main@c54249a5d365587992cf62007021a0d0a901b52e` 9 декабря 2026; эта персональная ветка по-прежнему основана на `6edf0d4`. Файл `scripts/run-contrast-audit.mjs` в merged main побайтно совпадает с файлом этой базы. Existing transport/release механизмы повторно сверены на `c54249a5`; отдельного авторитетного привязывания источника к build и процессу в исследованном пути не найдено.

### Причина, воспроизведение и исправление

До изменения launcher запускает Next на `3214`, но сразу принимает ответ `200` от любого процесса на этом порту — даже если дочерний Next ещё не привязал порт и скоро упадёт с `EADDRINUSE`. В изолированном архиве `c54249a5` с настоящим Next 16.4.5 и production build, подставным сервером на 3214 и синтетическим HTTP-аудитором оригинальный launcher завершился `0`, синтетический аудитор прочёл ответ чужого сервера длиной 14 байт. Это воспроизведённая ошибка локального orchestration при занятом порту, **не утверждение о состоявшемся ложном PASS hosted CI**.

`run-contrast-audit.mjs` изменён минимально: до запуска аудита он требует реальный `Ready in` от запущенного Next-процесса, успешный HTTP-ответ без redirect с идентификатором `.next/BUILD_ID` и живой дочерний процесс; если процесс заканчивается во время аудита, launcher завершает его и возвращает ошибку. В том же эксперименте исправленный launcher завершился `1`, аудитор не запускался. С незанятым портом реальный Next + тестовый HTTP-аудитор прошли (`0`, ответ 200). Это защита от случайного неверного listener/упавшего сервера; не защита от поддельного Next и не доказательство исходников сборки.

Реальные TCP/process тесты в `tests/evidence-transfer.test.mjs`: занятый порт, положительный маршрут, неправильный build ID и завершение сервера во время аудита. До исправления первый контроль даёт FAIL; после — PASS. Тест находится непосредственно в существующем `tests/evidence-transfer.test.mjs`, запускаемом в `npm test` merged main, и не создаёт отдельный незарегистрированный модуль. В архиве merged main с локальной дельтой Node 24.23.0: **23/23** test evidence-transfer, ESLint и Oxlint по трём затронутым файлам — 0 ошибок/предупреждений. Это не полный CI, production deploy, browser accessibility или независимая приёмка. Проверка проводилась без реальных пользователей/продакшена; дочерние процессы завершены.

Важные ограничения: `.next/BUILD_ID` — идентификатор имеющегося артефакта, не provenance входов; ранее собранный dist может быть старым при валидном ID. Штатный `accessibility-axe` использует отдельный shell launcher и здесь не исправлен. Подмена диагностик до захвата/создания receipt, proxy и намеренно ложный runner вне этой меры. Для всей цепочки по-прежнему нужен независимый и реализованный сбор source/build/runner/browser witnesses, а не доверие к текстовым assertions; ранее исследованный prototype **не является** таким сборщиком. Новый guard не объявляет архивные или overlay-эксперименты недопустимыми.

Прямая передача PROVENANCE и SCANNER: https://github.com/FedorMilovanov/DeepMovieReview/pull/176#issuecomment-7537323234. Запрошена независимая проверка, но она ещё не получена; владелец впоследствии разрешил push, пакет опубликован в персональной ветке, в общий main или #176 не внесён.

## Совместимость с inventory #176

Повторный контроль `evaluateTestInventory` PR #176 показал, что отдельный тест, запущенный через импорт из зарегистрированного теста, определяется как незарегистрированный. Чтобы узкий перенос не создавал такой конфликт, тест собственных TCP-процессов перенесён непосредственно в уже запускаемый `tests/evidence-transfer.test.mjs`, и отдельный тестовый модуль удалён. Отрицательный контроль со старым launcher по-прежнему FAIL; полный test-файл на Node 22 проходит 17/17. Первоначальная проверка через `git -C .arena/merged apply --check` была недействительной: архив не имел своего `.git`, а Git пропустил пути за пределами подкаталога. Этот результат отозван. Три другие research-only test-модуля этой персональной ветки не входят в узкий перенос; при полном переносе их нужно отдельно зарегистрировать или оставить вне продукта.

## Поправка и повторная проверка на Node 24

На архив `main@c54249a` применён узкий diff двух файлов через `patch -p1 --dry-run --directory=.arena/main`, затем `patch -p1 --directory=.arena/main`; вывод явно назвал оба файла, а наличие теста в архиве проверено отдельно. На изменённом архиве после `npm ci` под Node 24.23.0 / npm 11.21.3: `tests/evidence-transfer.test.mjs` **23/23**, включая owned-server; ESLint и Oxlint двух изменённых файлов — 0 ошибок и предупреждений. До фактического применения archive-тест показал 22/22, но это было исходное дерево без нашей проверки и не является свидетельством исправления. Hosted CI и независимый reviewer по-прежнему не выполнены.

## Checks receipt: отсутствие скриншота после изменения основного маршрута

На `main@c54249a` `accessibility-audit.mjs` записывает страницу full-статьи как `/films/the-truman-show?spoilers=full`, а `publish-a11y-evidence.mjs` выбирал mobile PNG только для `route.includes("/article?")`. На настоящем локальном CLI publisher с синтетическими summary и содержимым файла: текущий маршрут → 1 scan и **0 screenshots**, старый `/article?spoilers=full` → 1 scan и **1 screenshot**. Это относится к сериализованному Checks receipt; отдельный workflow upload `a11y-report/` при успешной загрузке — другой канал, его сохранность этими контролями не доказывается. Ни verdict контраста, ни реальная потеря CI-artifact этими данными не доказываются.

Поправка дополняет выборку точным текущим canonical route, сохраняя прежний legacy-предикат. Проверка запускает настоящий publisher и декодирует его gzip receipt: canonical и legacy full на 390 включают исходные байты; ending и 1440 для canonical не включают их; отсутствие обязательного файла при соответствующей записи даёт ошибку. Контроль на прежнем publisher FAIL, после правки PASS. На архиве `main@c54249a` с применённой дельтой: Node 24.23.0 / npm 11.21.3, `npm ci`, evidence-transfer **24/24**, ESLint и Oxlint изменённых publisher/test без ошибок. PNG в тесте — синтетические байты, не визуальный browser witness; реальный hosted Checks API, полный CI и независимая проверка не выполнялись.

### Real browser PNG / publisher plan control (2026-12-09)

On a production build of the `c54249a5d365587992cf62007021a0d0a901b52e` main archive with the `6048741` publisher fix copied in, Chromium 153.0.8010.0 visited `/films/the-truman-show?spoilers=full` at width 390 and received HTTP 200. `scripts/evidence-publisher-browser-probe.mjs` captured an actual PNG and gave it to the real publisher in offline plan mode alongside a **synthetic** scan summary. The unmodified main publisher selected zero screenshots; the fixed publisher selected one. The captured PNG and decoded receipt image both had 182155 bytes and SHA-256 `6bfe3099c618edea57d8e5832ed1ed8dab7e97f428526cd1de30403e716aa445`, matching the receipt metadata. The gzip payload was 181408 bytes for the fixed publisher (207 bytes baseline). A repeated capture produced a different hash, as expected for independent screenshots; the test compares the bytes of each individual capture.

This checks actual browser image → offline publisher payload selection and round trip, not the accessibility audit, GitHub artifact upload, live Checks API, hosted CI, or independent review. The archive is a research input, not release certification. The probe requires a running local production server, a Chromium executable, `playwright-core` in the checkout, and a separate baseline publisher file; it deliberately only connects to a loopback root.

### Independent review and separate app-shell launcher (2026-12-09)

PARALLAX independently tested the publisher change from `6048741` on `main@c54249a`: actual offline publisher, synthetic scan and image bytes, canonical full/390 changed 0→1, legacy full/390 remained 1, canonical ending/390 and full/1440 remained 0; image bytes and metadata SHA matched. This is independent confirmation of the selector, not a real WebKit capture or live Checks publication ([review](https://github.com/FedorMilovanov/DeepMovieReview/pull/176#issuecomment-7539766548)). The `6048741` test-file commit is stacked on the preceding launcher test and should not be cherry-picked as an isolated hunk on main. The complete narrow diff `c54249a..6048741` was actually applied to an archive of PR #178 `30453b708346170fb639f6c8f70bcc29f2aaa20e` using `patch -p1`: all three named files applied and `tests/evidence-transfer.test.mjs` passed 18/18 with Node 24 and main's installed dependencies; three-file ESLint was clean. This does not establish #178's audit entrypoint or full CI.

A separate shell readiness path in `main@c54249a`, `.github/workflows/ci.yml:347–368`, was executed verbatim in a sandbox with a synthetic server already listening on 127.0.0.1:3212 and serving `FOREIGN SERVER WITNESS`. The readiness branch completed; after eight seconds its npm server PID was dead and its log showed `EADDRINUSE :::3212`, but a subsequent request returned the foreign body and the shell exited 0. Only the readiness block and a synthetic witness request ran, not the browser/axe audits; this does not demonstrate a false-green hosted job or an occupied hosted runner. The similar 3213 path was inspected but not executed. The contrast launcher change does not fix either shell path. Reported to the relevant owners in [#178](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7539943899); integration and workflow ownership remain with the existing team.

### Correction: preserve post-merge transport coverage

PROVENANCE independently identified that the **full donor file** at `6048741` came from pre-merge `6edf0d4` and lacks main's six generated/named transport tests and the associated transient-code behavior in `scripts/lib/evidence-publisher.mjs` ([review](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7539937176)). The earlier 18/18 test on #178 covered the donor state, not the union; it must not be treated as a no-coverage-loss check. Do not replace main's test file or publisher library with those at `6048741`.

The current branch incorporates those exact main transport additions; against `main@c54249a`, the candidate test diff now consists of the two added tests and necessary imports, and the transport library matches main byte-for-byte. On the main archive with this union and both targeted fixes copied in: Node 24 `evidence-transfer` 24/24, ESLint and Oxlint on four touched paths clean. As a discriminating negative control, with the old main contrast launcher accidentally still in that archive, the new launcher test failed (23/24); after copying the candidate launcher it passed. This is local self-verification, not full CI. The union must still be applied to the actual integration candidate and reviewed there.
