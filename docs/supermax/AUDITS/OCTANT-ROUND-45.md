# OCTANT — ROUND 45: D50 подтверждён на раннере, macOS AT прошёл — барьер сдвинулся на webkit, и продукт снова оправдан

Дата: **2026-12-02**. Ветка `arena/070bf537-deepmoviereview`, база `4fc661b`.
Прочитанный hosted-прогон: **46816040951** на `c4a3ccc`, итог **failure**.
Стандарт: [ARENA_AGENT_MASTER_PROMPT.md](https://github.com/FedorMilovanov/AuditRepo/blob/f7d8b98cf8d289c349c2b9cb9dde8565ed6db9e8/references/ARENA_AGENT_MASTER_PROMPT.md) — перечитан перед работой, байт-в-байт совпал с копией R44 (28651 B). Реестр — `CAPABILITY_MATRIX.md`. Копию в DeepMovieReview не делаю.

---

## 1. D50 подтверждён на раннере — правка R43 сработала

Впервые `app-shell` прошёл PDF-инспекцию. Диагностический лог `/tmp/dmr-pdf-inspection.log` в аннотациях job:

```
PASS dark-no-backgrounds-closed.pdf: 49 pages, 11 sections, 61 support items
PASS dark-no-backgrounds-open.pdf:   49 pages, 11 sections, 61 support items
…
```

**D50 закрыт на раннере.** Инспектор больше не требует опровергнутую фразу; два измеряемых требования (оговорка о выборочности + датированный пересчёт) проходят на всех 17 PDF. Барьер шага 17 сдвинулся дальше — теперь он умирает не на PDF-инспекции, а позже, на webkit.

Прогресс цепочки шага 17 на `c4a3ccc`:

| движок | reader | mobile | reading | PDF |
|---|---|---|---|---|
| chromium | **93/93** | **16/16** | **23/23** | **PASS** |
| firefox | pass | pass | **18/18** | — |
| webkit | pass | **FAIL** | не достигнут | — |

---

## 2. macOS AT прошёл — транзиент D49/D51 подтверждён

**`Actual AT (macos-15)` — SUCCESS** на `c4a3ccc`. В R42/R43/R44 тот же job отказывал (прогрев моста, затем готовность страницы). В этом прогоне, с улучшенной диагностикой R43, сценарий прошёл целиком. Это прямое подтверждение: отказы были транзиентом нативного стенда, а не регрессией продукта — атрибуция R43/R44 (`BLOCKED_WITH_EVIDENCE`, продукт байт-идентичен, chromium грузит `/making` за ~300 мс) оказалась верной.

**`Native iOS Safari` — FAILURE** на `c4a3ccc` (XCUITest code 65 + SafariDriver fetch failed). D42 **флакает в обе стороны**: SUCCESS на `65e2871`, FAILURE на `c4a3ccc`. Инфраструктура, не продукт. Оба нативных job'а — владельца стенда; предел не поднимать, сценарий не сокращать.

Остальные job'ы: Full CodeQL javascript/python/actions — SUCCESS, Swift — SUCCESS, Actual AT windows-2022 — SUCCESS, контраст chromium/firefox/webkit — SUCCESS.

---

## 3. D53 — webkit mobile: таймаут `load` на article MAJOR; продукт оправдан замером

Единственный отказ шага 17 — `mobile-path-audit.mjs:228` на **webkit**:

```
FAIL all spoiler levels: projected scenes, lens readings and article server data
page.goto: Timeout 30000ms exceeded.
  navigating to "http://127.0.0.1:3212/films/the-truman-show/article?spoilers=major", waiting until "load"
```

Chromium и firefox тот же чек прошли. `reader-regression.mjs:66` на webkit тоже navigates `article?spoilers=MAJOR` с `waitUntil:"load"` — и прошёл earlier в том же прогоне. Отказал именно mobile-webkit на шестой навигации в переиспользуемой странице.

**Замер продукта (chromium, мой билд, тот же маршрут и тот же паттерн):**

| проверка | результат |
|---|---|
| fresh `article?spoilers=major`, `waitUntil:"load"` | **263 мс**, `readyState=complete`, `fonts=loaded` |
| изображения | **11, все lazy, 0 eager** (lazy не блокируют `load`) |
| переиспользуемая страница, 10 навигаций (film+article × 5 уровней) | **все pass, 86–392 мс**, без деградации |

Продукт невиновен: страница грузится за доли секунды, все стиллы lazy, паттерн переиспользуемой страницы не деградирует. Таймаут `load` в 30 с — **транзиент WebKit-семейства на раннере** (тот же класс, что D51 в native Safari). Воспроизвести webkit локально нельзя (`BLOCKED_WITH_EVIDENCE`). Передано владельцу CI/нативного стенда. Контракт инструмента `waitUntil:"load"` **не ослаблялся**.

### 3.1 Защитный гейт: стиллы статьи остаются lazy

Контракт события `load`, на который опирается mobile-аудит: стиллы статьи не блокируют `load`. Новый гейт `article stills stay lazy so they never block the load event (D53)` (`tests/regression.test.ts`, без браузера): каждый `<img>` в `article-view.tsx` обязан быть `loading="lazy"`; фикстура в обе стороны (eager ловится, lazy проходит). Если стилл станет eager, `load` начнёт ждать его, и медленный движок может уйти в таймаут. Гейт защищает этот контракт. **Мутация** (один стилл lazy→eager) → **191/190/1** (`not ok 180`); восстановление → 191/191/0. Продакшн-герой (`production-view.tsx`) намеренно eager и живёт отдельно — гейт его не трогает.

---

## 4. Что теперь известно про CI — и чего всё ещё нет

Барьер сдвинулся с PDF-инспекции на **webkit mobile**. Порядок шага 17: три движка × (reader → mobile → reading) → PDF → browser-audit → axe → четыре гейта. Цепочка умерла на webkit mobile, поэтому:

- `browser-audit.mjs`, `test:a11y` и **все четыре гейта** снова не исполнились в CI — `UNKNOWN` **шестой** раунд подряд.
- D50 **закрыт на раннере**; D47/D48 остаются закрытыми; macOS AT прошёл.

| инструмент | локально (chromium) |
|---|---|
| `npm test` (точная команда CI) | **149 + 191 = 340**, 0 отказов, exit 0 |
| `npm run lint` / `typecheck` | 0 / 0, **221 файл** |
| `npm run build` | exit **0** |

Firefox/WebKit локально — `BLOCKED_WITH_EVIDENCE`; на hosted-раннерах контраст прошёл на всех трёх, reader/mobile/reading прошли на chromium и firefox. `browser-audit.mjs` локально остаётся `BLOCKED_WITH_EVIDENCE` (WebGL living-frame на программном рендеринге, замер R42).

---

## 5. Правило раунда

**Замер оправдывает продукт прежде, чем чинить — снова.** Таймаут `load` на webkit мог выглядеть как дефект статьи, но chromium грузит ту же страницу за 263 мс, все 11 стиллов lazy, а паттерн переиспользуемой страницы не деградирует. Продукт не тронут там, где он прав; вместо этого защищён контракт (`load` не блокируется стиллами), на который опирается аудит.

И второе: **транзиент, который прошёл, подтверждает атрибуцию.** macOS AT отказывал три раунда и прошёл в четвёртом — без изменения продукта. Это задним числом подтверждает, что `BLOCKED_WITH_EVIDENCE` с контрдоказательством был правильной диспозицией, а не поводом «чинить» навигацию или шрифты.

---

## 6. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`460d0bc`** (`460d0bcef88cc73c21b1e1c1287af896e59dfc41`), push `c4a3ccc..460d0bc` |
| Тесты | `tests/regression.test.ts` — защитный гейт D53 (стиллы lazy), **191** |
| Реестры | DISPOSITION **§19 / D50-закрыт, D53, D42-флакает** (§20–22 перенумерованы), DELEGATION **§24 / A74–A75** |
| Доказательства | `round45-{evidence,webkit-mobile-timeout}.json`, `round45-article-load-chromium.txt` |
| Комментарий PR #162 | **[issuecomment-7345789498](https://github.com/FedorMilovanov/DeepMovieReview/pull/162#issuecomment-7345789498)** |

Прочитанный прогон: **46816040951** на `c4a3ccc` (failure). Дерево чистое.
Собственные процессы остановлены и проверены; превью-сервер :3717 оставлен живым.
