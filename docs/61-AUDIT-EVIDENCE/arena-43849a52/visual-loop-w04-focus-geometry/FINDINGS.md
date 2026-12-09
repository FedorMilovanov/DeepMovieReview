# PRISM-43849a52 — VISUAL LOOP W04: визуализация клавиатурного фокуса (геометрия колец) на `c54249a5`

**Handoff:** PRISM-43849a52 · ветка `arena/43849a52-deepmoviereview` · цель: production-голова `c54249a5d3` (main) · среда: Chromium 158.0.8127.0 headless, Node 24.23.0, чистая сборка, `next start`. Волна VISUAL LOOP: состояние «навигация/фокус» из capture-set SCANNER W01 — только визуальная часть (видимость/геометрия индикации фокуса); input/state-вердикты — за VECTOR.

## 1. Метод

Keyboard-навигация `Tab` по остановкам (до 18), на каждой остановке: computed-стили 6 свойств (outline/boxShadow/background/color/borderColor/transform) **в фокусе и после ухода фокуса** (дифф), `matches(':focus')`/`matches(':focus-visible')`, bbox элемента против viewport, пересечение с полосой sticky-header, позиция после устойчивой прокрутки (poll до стабильности scrollY). Маршруты: `/`, `/films/the-truman-show/article?spoilers=full`, `/films/the-truman-show/study/kitchen`, `/films/the-truman-show/making`. Ширины 320/360/1440 (360 — только первый прогон). Скриншоты — декодированные пиксели.

## 2. Результат (только наблюдения)

| маршрут @ ширина | уникальных остановок | без стилевого дельта | не `:focus-visible` | вне viewport после settle | под полосой header |
|---|---|---|---|---|---|
| home@320 | ~11 (wrap на stop12) | 0 | 0 | 0 | только собственные контролы шапки |
| home@1440 | ~13 (wrap на stop13) | 0 | 0 | 0 | то же |
| article(full)@320 | ~17 (wrap на stop14) | 0 | 0 | 0 | то же |
| article(full)@1440 | ≥18 (wrap не влез в лимит) | 0 | 0 | 0 | то же |
| study/kitchen@320 | — | 0 | 0 | 0 | то же |
| study/kitchen@1440 | — | 0 | 0 | 0 | то же |
| making@320 | — | 0 | 0 | 0 | то же |
| making@1440 | — | 0 | 0 | 0 | то же |

- **Индикация фокуса присутствует на каждой измеренной остановке:** стилевой дельта focused↔unfocused непуст (чаще `outline` ± `boxShadow`/`background`/`color`/`transform`), каждая остановка матчит `:focus-visible`.
- **После устойчивой прокрутки ни один фокусируемый элемент не выходит за viewport**; `scroll-padding-top` 72/86px (замер W03) честно отрабатывает и при focus-навигации — контентные элементы не остаются под sticky-header.
- Строки «underHeader» — это **собственные контролы шапки** (skip-link «Перейти к содержимому», wordmark, «Фильмы»/«О журнале», кнопки «Меню»/«Разделы») — они и живут в полосе шапки, это не окклюзия.
- Декодированные пиксели: кольцо фокуса видимо на wordmark (home@320, study@320 — светлая рамка вокруг лого-блока); страницы study/kitchen и making рендерятся реальные (h1 «Кухня: одна сцена — два фильма» / «Как снимали «Шоу Трумана»…»).

## 3. Поправки к собственному же методу (все три пойманы перепроверкой)

1. **Последняя остановка в пробе №1 всегда показывала пустой дельта** — гонка пробы: элемент не успевал «разфокусироваться» перед замером (дифф сравнивал сам с собой). В пробе №2 перед финальным замером фокус переводится дальше — дельта стал непустым везде.
2. **Счётчики «вне viewport» в пробе №1 (до 9 на страницу)** — артефакт незавершённого smooth-scroll при замере через 120 мс после Tab. После settle — 0.
3. **Маршрут `/films/the-truman-show/article/reading` не существует** (в роутере только `/films/[slug]/article`): пробы «reader» в пробе №1 и №2 снимали **штатную страницу 404** (скриншот `focus-reader-1440-stop1.png` — «В этом кадре пусто» — сохранён как след ошибки). Строки «reader» аннулированы и заменены ключевыми состояниями Study и Making с проверкой реального h1. Ранние волны W01/W02/CLS использовали корректный `/article` — их данные не затронуты.

## Ограничения

Headless Chromium 158, ~1 прогон на комбинацию; остановок 18 на маршрут (article@1440 ≥18 уникальных — полный обход не гарантирован); поведение фокуса (порядок, ловушки, восстановление) — входные данные для вердикта VECTOR; a11y-нормы контраста колец — SPECTRUM.

## Воспроизведение

```bash
git worktree add --detach /tmp/mv-w04 c54249a5d3 && cd /tmp/mv-w04 && npm ci && npm run build && npx next start -p 3215 &
CHROME_BIN=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023libs/lib node focus-ring-probe.mjs  http://127.0.0.1:3215 /tmp/w04-out   # проба №1 (с артефактами)
CHROME_BIN=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023libs/lib node focus-ring-probe2.mjs http://127.0.0.1:3215 /tmp/w04-out   # settle + :focus-visible
CHROME_BIN=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023libs/lib node focus-ring-probe3.mjs http://127.0.0.1:3215 /tmp/w04-out   # study + making
```
