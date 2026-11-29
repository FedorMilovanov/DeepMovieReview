# 77 — Внешние источники для «Глубоких вод»: отбор золота (2026-11-29)

Правило отбора: берём только то, что (1) меняет продукт, (2) проверяемо по ссылке, (3) применимо к нашей логике «кадр → протокол → возражение → сноска» и к реестру опор. Всё, что не проходит хотя бы один пункт, остаётся в конце как «второй эшелон» или выбрасывается.

## Золото (7)

### 1. Admiralty code / NATO AJP-2.1 — две независимые оси
`A–F` — надёжность источника по истории; `1–6` — достоверность конкретного сообщения. Оси независимы: надёжный источник может принести сомнительное (A4), ненадёжный — подтверждённое (E1).
Наша дыра: в реестре есть только вторая ось («установлено / не установлено»), а первой нет. Кадр, субтитр, интервью и пересказ сейчас лежат в одном списке.
Что даёт: два поля в каждой опоре — класс источника и статус подтверждения. Это делается без нового интерфейса.
- https://pangearesearch.substack.com/p/the-admiralty-code-nato-6x6-system
- https://nhimg.org/intelligence-confidence-and-reliability-guide
- https://www.dogesec.com/blog/representing_admiralty_codes_in_stix/
- https://grokipedia.com/page/Admiralty_code
- https://itpracticeexams.com/kb/cysa-plus/threat-intelligence-confidence-levels/

### 2. ACH, Хойер — матрица, а не абзац
Гипотезы в столбцах, опоры в строках, в клетке `C` / `I` / `n/a` / `?`. Ищем не подтверждения, а противоречия; выживает гипотеза с наименьшим числом `I`.
Наш «сильнейший аргумент против» сейчас — литературный абзац. Матрица превращает его в проверяемую вещь: три гипотезы о Sirius (шутка декоратора / студия рядом / мир нарисован) и что каждая опора говорит о каждой.
- https://intelligencenotes.com/08-Guides--and--Manuals/Analytical-Frameworks/Analysis-of-Competing-Hypotheses
- https://liberty91.com/blog/cti-trenches-analyst-tradecraft
- https://osintverse.com/resources/ebooks/psychology-of-intelligence-analysis
- https://sosintel.co.uk/mastering-the-analysis-of-competing-hypotheses-ach-a-practical-framework-for-clear-thinking/
- https://books.google.com/books/about/Structured_Analytic_Techniques_for_Intel.html?id=69jBDwAAQBAJ

### 3. ICD 203 / слова Кента — не смешивать вероятность и уверенность
Словарь вероятности (почти невозможно … почти наверняка) отделён от уверенности в суждении. Одно предложение не должно нести оба смысла.
Наш протокол сейчас пишет «не установлено» и «мы уверены» одной интонацией. Нужны две разные строки.
- https://en.wikipedia.org/wiki/Words_of_estimative_probability
- https://archive.ph/tRT7T
- https://everything.explained.today/Words_of_estimative_probability/

### 4. PROV-O — происхождение как структура
Entity / Activity / Agent, связи `wasGeneratedBy`, `used`, `wasDerivedFrom`, `wasAttributedTo`.
Наши записи хранят ссылку и таймкод, но не хранят, кто и чем произвёл наблюдение и из какой версии источника. Пять полей закрывают вопрос.
- https://www.w3.org/blog/2012/the-prov-ontology-an-update/
- https://casrai.org/dictionary/term/prov-o
- https://knowledgesidekick.org/standards/prov-o/

### 5. ClaimReview — машинночитаемый вердикт
`claimReviewed` + `reviewRating` + автор. Даёт rich results и попадание в фактчекинговые сводки; для генеративных движков это сигнал «здесь проверяли».
Нам это даёт не трафик, а дисциплину: утверждение, у которого нет поля вердикта, не публикуется.
- https://developers.google.com/fact-check/tools/api/reference/rest/v1alpha1/pages
- https://inferensys.com/glossary/generative-engine-optimization/factual-grounding-techniques/claimreview
- https://therawragency.com/2020/04/a-deep-dive-into-the-fact-check-structured-data-who-is-it-right-for/

### 6. [in]Transition — формат «работа + заявление автора + подписанные рецензии»
Рецензируемый журнал видеографической критики: к каждому видео — statement автора и одна-две подписанные рецензии; рецензии публикуются, а не прячутся.
Это буквально наша петля «версия → возражение → предел», только с внешней валидацией и публичным следом. Плюс путь публикации, если глава станет достаточно строгой.
- https://mediacommons.org/intransition/about-intransition
- https://intransition.openlibhums.org/issue/1969/info/
- https://intransition.openlibhums.org/issue/1427/info/
- https://intransition.openlibhums.org/issue/923/info/
- https://intransition.openlibhums.org/article/id/11410/

### 7. Leavitt & Christenfeld, 2011 — спойлер как инструмент, не как урон
819 участников, три жанра: подсказка исхода не снижала, а слегка повышала удовольствие; объяснение — «fluency»: зная финал, читатель видит конструкцию.
Для нас это переопределяет шкалу NONE/MAJOR: NONE — не «безопасная версия», а другая оптика. И это снимает моральный тон с предупреждения.
- https://www.universityofcalifornia.edu/news/spoiler-alert-spoilers-make-you-enjoy-stories-more
- https://www.mentalfloss.com/article/83357/research-argues-spoilers-make-stories-better
- https://www.psychologicalscience.org/news/spoilers-do-not-ruin-stories-study-says.html
- https://spartanshield.org/19137/feature/the-science-behind-spoilers/

## Второй эшелон (применимо, но не в этой волне)

- IFCN Code of Principles (пять обязательств, включая открытые исправления) — https://fullfact.org/blog/2016/sep/international-factchecking-network-code-principles/ · https://fullfact.org/about/international-networks/ · https://ifcncodeofprinciples.poynter.org/application/public/full-fact/31D116D5-EC96-0F01-9EE0-7477583F4403
- Full Fact: минимум два независимых источника — https://factually.co/fact-checks/media/how-fullfact-charity-finds-verifies-facts-2bd691 · https://www.ukjournohub.com/blog/fact-checking-at-scale-uk
- Reuters: методологическая сноска рядом с графиком — https://graphics.reuters.com/world-coronavirus-tracker-and-maps/en/methodology/ · https://www.reuters.com/graphics/REUTERS-WAY/xmvjemqndpr/
- Wikipedia: «verifiable, not verified»; сноска на каждое спорное утверждение — https://en.wikipedia.org/wiki/Wikipedia:Verifiability
- Registered Reports: рецензия до результата — https://casrai.org/guides/registered-reports-publishing-format · https://uark.libguides.com/c.php?g=986752&p=7136629 · https://www.alfredscholar.com/blog/what-are-registered-reports-a-guide-to-pre-results-peer-review/
- Metaculus: калибровка и публичный трек-рекорд — https://predictionmarketsindex.com/platforms/metaculus/ · https://grokipedia.com/page/Metaculus
- The Pudding: пиннинг + пошаговая подсветка — https://scrollytell.ing/the-pudding-series-the-unlikely-odds-of-making-it-big/ · https://scrollytell.ing/the-pudding-series-the-naked-truth/
- Anatomy of a Scene: разбор сцены моментом за моментом — https://www.nytimes.com/2019/09/17/insider/anatomy-of-a-scene-insider.html
- MUBI Notebook: критика отделена от новостей, печатная система — https://mubi.com/en/notebook/posts/the-new-notebook-david-hudson-returns · https://www.creativereview.co.uk/mubi-notebook-magazine-cinema/
- Senses of Cinema, La Furia Umana — https://www.sensesofcinema.com/ · http://www.lafuriaumana.it/
- Criterion: перезапуск сайта 2018 — https://www.criterion.com/current/posts/5617-welcome-to-our-new-site
- Pentagram × Sight & Sound (видимая сетка, капс-мастхед) — https://www.creativeboom.com/inspiration/pentagram-redesigns-iconic-british-film-institute-mag-sight-and-sound/
- Pentagram × Frieze (кастомная гарнитура из мастхеда) — https://www.pentagram.com/work/frieze
- «Искусство кино» (Charmer, 2018): типографика несёт структуру — https://charmerstudio.com/ru/cases/art-of-cinema · https://tagline.ru/charmer/cases/iskusstvo-kino/
- Butterick: 45–90 знаков в строке, 120–145 % интерлиньяж — https://practicaltypography.com/typography-in-ten-minutes.html
- Hullman: как показывать неопределённость (HOPs, квантильные дотплоты) — https://users.eecs.northwestern.edu/~jhullman/research.html · https://users.eecs.northwestern.edu/~jhullman/vis_rhetoric.pdf
- «Epistemic status» как жанровая привычка — https://www.lesswrong.com/s/uLEjM2ij5y3CXXW6c/p/zTfSXQracE7TW8x4w

## Триаж: нужно / позже / не брать

| Источник | Реально нужно | Как вводить | К чему приведёт | Вердикт |
|---|---|---|---|---|
| Admiralty, две оси | Да | 2 поля в опоре: класс источника (кадр/субтитр/интервью/пересказ), статус (подтверждено/логично/сомнительно/не оценивается). Правится `film-package-integrity`, реестр, плашка | +90 значений данных, тесты интегральности обновляются; интерфейс не меняется | **Сейчас** |
| ICD 203, вероятность ≠ уверенность | Да, но в урезанном виде | Две подписи: «установлено» и «наше чтение», плюс одна строка уверенности на главу. Без канцелярских «почти наверняка» | Тон меняется, объём текста растёт на 2 строки | **Сейчас** |
| ACH, матрица | Да, но в приложении | 3 гипотезы × 5 опор в конце главы, вне основного чтения. В тексте — ссылка «смотреть матрицу» | Если вынести в текст — чтение превращается в таблицу. Риск реальный | **Позже, в приложении** |
| PROV-O | Частично | Не онтология, а 3 поля: кто наблюдал, чем, из какой версии источника | Сейчас автор один, поля будут почти пустыми — шум вместо честности | **Позже** |
| ClaimReview | Нет | — | Google требует статус фактчекинговой организации и несколько проверок; для киноинтерпретации это категориальная ошибка, разметку проигнорируют | **Не брать** |
| [in]Transition | Нет | — | Формат ценный, но требует внешних рецензентов и редакционного процесса — это институция, не фича | **Не брать в волну** |
| Спойлеры (Leavitt) | Да, как рамка | Переписать абзац о шкале: NONE — другая оптика, а не «безопасная версия» | Меняется маркетинговый смысл шкалы; предупреждение остаётся | **Сейчас, копирайт** |
| IFCN / Full Fact | Частично | Только политика исправлений и правило «один первичный источник + заявленное ограничение» | Требование «два независимых источника» заблокирует большинство кадровых утверждений | **Только политика** |
| Registered Reports, Metaculus | Нет | — | Академия и прогнозы; к журналу о кино не относятся | **Не брать** |
| The Pudding, scrollytelling | Нет | — | Дорогая JS-механика против чтения и reduced-motion | **Не брать** |
| Butterick, сетка, Hullman | Уже учтено | Проверить меру строки и интерлиньяж на статье | Ничего нового | **Проверить, не вводить** |

## Что это меняет в задачах

- **Реестр (GM‑02 / ARCHITECT):** две оси вместо одной; пять полей происхождения.
- **Глава 01 (SUPER):** возражение печатается как матрица из трёх гипотез, а не как абзац.
- **Методология (страница):** словарь вероятности и отдельная строка уверенности; политика исправлений.
- **SEO / разметка (ENGINEERING):** ClaimReview JSON-LD на записях с вердиктом.
- **Шкала спойлеров:** переопределить NONE/MAJOR по fluency, а не по «страху испортить».
