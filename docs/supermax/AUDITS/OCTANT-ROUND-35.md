# OCTANT — ROUND 35: Scripture is cited for what the text says

Date: 2026-12-01. Tree: `ede384d` (R34) + this round's edits.
Branch `arena/070bf537-deepmoviereview`. Evidence: `evidence/round35-*`.

## 1. Scope

The two editorial items carried open since R31: the «распни»/«осанна» crowd claim
in `the-truman-show-canonical.ts` and the Jonah teleology in
`the-truman-show-article.ts`. Both turned out to be the **same class as D28** — a
conclusion asserting what its own cited text does not state — and the probe found
a third defect next to them that nobody had reported.

## 2. What was measured, before any edit

`evidence/round35-probe.ts`, run against the real registry: **5 findings**.

| # | Surface | Finding |
|---|---|---|
| 1 | `truman-mod-biblical.observation` | «Бытие 1:3» quoted inline, never declared |
| 2 | same | «осанна» quoted, no entry verse declared |
| 3 | same | «распни» quoted, no Passion verse declared |
| 4 | same | «та толпа, что кричала…» — one crowd asserted for both cries |
| 5 | `truman-article-biblical-aside` | a purpose resting on Иона 1:4 alone |

## 3. The three dispositions

**D34 — the crowd.** «И сами зрители показа — та толпа, что кричала «распни» и
кричала «осанна»» states that the Palm Sunday crowd and the crowd before Pilate
were the same people. The Gospels do not report that identity; it is a homiletic
inference presented as a fact. The rewrite keeps the moral point — a person turned
into a spectacle — and names the two crowds as kindred, not identical, stating the
silence outright: «одни ли это были люди, Евангелие не сообщает». Both cries now
carry their verses (Матфея 21:9, Луки 23:21).

**D35 — the undeclared citation.** «да будет свет» (Бытие 1:3) was quoted but
absent from `scriptureRefs`, and neither cry had any verse declared. Three
references added. This is the defect the probe found that no editor had reported.

**D36 — Jonah.** «буря … посылается с другой целью — чтобы очнуться и вернуться
(Иона 1:4)» attributes a purpose to a verse that reports an event: God sent the
wind. The purpose is real in the book, but it is carried by the **outcome** verses,
so the prose now cites those: the sailors «убоялись Господа» and sacrificed
(Иона 1:16), Nineveh turned and God relented (Иона 3:10). Иона 1:4 stays for the
storm's onset, where it belongs. Nothing was deleted; the claim was moved onto the
text that carries it.

## 4. The gate

`Scripture is cited for what the cited text actually says` — four rules:

1. an inline citation must be declared, with abbreviations normalised («Ин 8:31–32»
   in prose vs «Иоанна 8:31–32» in refs — raw string comparison would report every
   abbreviation as undeclared);
2. a quoted cry needs a verse **for that cry**, not merely any Gospel reference;
3. a purpose may not rest on an event-only verse alone;
4. two crowds may not be asserted to be one.

**MAIN 5 → 0. Candidate `4a09e96a`: 5** — all five, including the one no editor
reported. The candidate scan is a source-text scan with the same rules: its tree
cannot be compiled inside this `rootDir` (TS5011), so the gate was not executed
against its registry. That limit is recorded, not hidden.

**My own error.** The first fixture asserted a total of 5 findings where the rules
produce 4 — I had counted the cry fixture twice. Replaced the total with **one
assertion per rule**, positive and negative each, so a silent rule cannot hide
behind another rule's double count. That is stronger than the count it replaced.

## 5. Rendered verification

Each surface checked for **its own** text — the module lives on the dossier, the
aside in the article. My first combined check reported false failures for exactly
that reason; the corrected per-surface check:

| surface | result |
|---|---|
| `/films/the-truman-show?spoilers=ending` | 200 — two crowds, Gospel silence, both cry refs present; stale wording absent |
| `/films/the-truman-show/article?spoilers=ending` | 200 — Иона 1:16 + 3:10 and both outcomes present; stale purpose wording absent |

## 6. Gates on this tree

| gate | result |
|---|---|
| regression | **183 / 183 / 0** (was 182; +1 gate) |
| lint | **0 / 0** (213 files) |
| tsc / build | **0 / 0** |
| route stability | **28 pairs, 8 absent, 0 failures** |
| deep link, `RUNS=6` | **72 runs, 0 failures** |
| axe | **33 Chromium scans, 0 violations**; 2 failures = missing Firefox/WebKit binaries |
| reader handover, 8× | **1 of 2 over budget** — D33 still open |

**The 72/0 deep-link result does not contradict R34.** Without CPU throttling the
handover defect stays asleep; re-measured under throttling in the same round, it
still fails (CLS 0.2332). Reporting only the green number would have quietly
retired an open defect.

## 7. Limits

Chromium `READY_VERIFIED`; Firefox and WebKit `BLOCKED_WITH_EVIDENCE`; physical
devices and screen readers `UNKNOWN`. The candidate comparison is a source-text
scan, not an executed gate. The scriptural judgements here are about **what the
cited text states**, not about theology: where the text is silent, the prose now
says so instead of filling the silence.

## 8. Handover

- **#160 / #157**: five findings on the candidate; the gate is in MAIN and will go
  red there. The fixes are three prose edits and five declared references.
- **D33** remains open on a reader decision (R34 §3) — unchanged by this round.
- **#153** acceptance walk still outstanding.

## 9. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`843f6ec`** (`ede384d..843f6ec`) |
| Изменено | 13 файлов, +861 / −6; рабочее дерево чистое |
| Комментарий #160 | `issuecomment-7321194783` (полная форма) |
| Комментарий #157 | `issuecomment-7321199049` |
| Комментарий #159 | `issuecomment-7321199622` |
| Комментарий #153 | `issuecomment-7321200186` |
| Реестры | DISPOSITION **§9 / D34–D36** (+ строка блокера), DELEGATION **§14 / A32–A35** |
| Доказательства | `round35-evidence.json`, `round35-probe.ts`, `round35-rendered.json`, `round35-regression.txt`, `round35-route-stability.txt`, `round35-deeplink-72runs.txt`, `round35-handover-still-open.txt` |

Публичная сборка на `:3717` пересобрана и перезапущена после правок данных
(`main-preview-de3fb56e`); рендер проверен на ней, а не на исходниках.
