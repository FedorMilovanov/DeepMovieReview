# OCTANT — ROUND 36: acceptance walk of #153

Date: 2026-12-01. Subject: **PR #153 `06c699adcee45154031607ea92bf3fc832252693`**
(`max/152-truman-reading`), 89 files, +3714 / −2043.
Branch `arena/070bf537-deepmoviereview`. Evidence: `evidence/round36-*`.

**Standard read before the build:** AuditRepo `ARENA_AGENT_MASTER_PROMPT.md` @
`f7d8b98cf8d289c349c2b9cb9dde8565ed6db9e8`. Six-state vocabulary applied throughout.

## 1. Method

The PR itself says the browser route check, old links and regressions **have not
been run on the exact HEAD**. That is the acceptance gap, so I ran them:

- detached worktree `/tmp/wt-r36` at `06c699ad` — no new branch, no second Reader;
- real `npm ci` (312 packages, **next 16.4.5**), real `npm run build` (exit 0);
- server on `:3921`, public build;
- the candidate's **own** audits inside its tree; MAIN's portable instruments
  pointed at the candidate server.

## 2. What holds

| Claim | State | Evidence |
|---|---|---|
| unified route, `/article` redirects with the spoiler level | `READY_VERIFIED` | 308 → `/films/the-truman-show`, `?spoilers=major`/`ending` preserved, fragment survives in Chromium |
| old dossier anchors live in a collapsible appendix | `READY_VERIFIED` | `#truman-mod-biblical` exists, sits inside `#film-evidence-appendix`, and the appendix **opens itself** |
| spoiler gate | `READY_VERIFIED` | at default level the ending section is absent; body 3486 chars |
| stills registry and rights #43 untouched | `READY_VERIFIED` | the diff touches neither the registry nor `docs/` |
| corpus not lost | `READY_VERIFIED` | 10 sections, 83 paragraphs, 1 aside, 13 illustrations, 9 timelines — identical counts; 6368 → 6233 words (−2.1%) |
| «56 paragraphs rewritten» | `AVAILABLE_NOT_TESTED` | counts and word delta are consistent with a rewrite; a per-paragraph diff of 56 rewrites was not performed |

## 3. Proven losses

**L1 — anchor landing is broken on the unified route.** MAIN's deep-link
instrument against `:3921`, `RUNS=2`: **24 runs, 28 failures**. Delta **−502px** at
390, **−536px** at 1440; my own probe at `#truman-article-bonds` reads **−585px**.
Budget is **8px**. The offset is identical at 500 / 1500 / 3000 / 5000 ms — this is
not a settling artefact. MAIN's own reader path passes **72/0** on the same instrument.

**L2 — opening the full article keeps the paragraph but loses the reader's place.**
From `?spoilers=minor#truman-article-method-1` at `scrollY 1497`, clicking «Полный
разбор» lands at `?spoilers=full` **with no fragment**, `scrollY 0`, and the same
paragraph **1287px below** the viewport top. The PR's claim is half true: the text
survives, the reading position does not.

**L3 — the candidate fails its own premium audit.** MAIN **69/69 (100/100)** →
candidate **61/69 (88/100)**. New failures: LA08, LA09, MO04, **IM03**, **IM04**,
CR07, CR11, CR12. IM03 forbids any PNG in `public/art` and the PR adds
`deep-waters-emblem.png`; IM04 caps art at 10 MB and the tree reaches **10.1 MB**.

**L4 — film001 audit 72/73**, losing I18 (asset references).

**L5 — layout shift on the reader path.** CLS up to **0.2186** at 390; most runs
0.0458–0.1522. MAIN unthrottled: 0.0008.

**L6 — four of eight new art files carry no provenance manifest.**
`observatory-manifests.ts` covers the four webp variants with accurate byte sizes
and a generated-provenance block. `deep-waters-emblem.png`, `deep-waters-hover.mp4`,
`observatory-desktop.mp4`, `observatory-mobile.mp4` have **no manifest anywhere**:
**2,310,950 bytes — 90%** of the 2,565,680 bytes this PR adds. Per #158, unverified
assets are not promoted to public.

**L7 — the declared source reference matches no shipped byte.**
`provenance.sourceReference sha256:abeeefd7…` equals **none** of the eight shipped
digests (`round36-art-hashes.json`). The referenced master is not in the repository,
so the provenance cannot be checked against what actually ships.

**L8 — the lock is below the chosen security fix.** #153 carries **next 16.4.5**;
MAIN carries **16.4.6**. Same class as #155. The old lock must not be poured over
the candidate.

**L9 — the known candidate test still fails.** Candidate regression **144 tests,
143 pass, 1 fail** — test №34 («Node and shell bundle tools preserve source PTS…»).
MAIN: **183/183/0**.

## 4. Fair nuances — where a red number overstates the defect

- **CR12 and I18 read a fixed list of data modules** and do not know about the two
  new ones (`observatory-manifests.ts`, `observatory-artwork.ts`). All eight files
  **are** referenced in code, so «orphan» is partly a **scanner coverage gap**. The
  fix is to widen the scanner, not to delete assets.
- The four webp variants **do** have a real per-asset registry with accurate byte
  sizes — that part of #158's requirement is met by this PR, and it should be
  credited.
- The corpus is **not** lost. Identical block counts and a −2.1% word delta are
  consistent with the claimed rewrite, not with deletion.

## 5. Verdict

**NOT READY TO MERGE.** The redirect, the appendix, the spoiler gate and corpus
preservation are verified and good. Two reader-facing regressions (L1 landing,
L2 reading position) and the art/provenance gaps (L6, L7) are **proven losses** to
hand back to the author.

Per **#153 MAX SOLO** I did not build a second Reader, did not promote any art, and
did not merge. The four unmanifested files stay out of MAIN until #158 supplies
their per-asset record.

## 6. Limits

Chromium `READY_VERIFIED`; Firefox and WebKit `BLOCKED_WITH_EVIDENCE`; physical
devices and assistive technology `UNKNOWN`. The candidate build is
`READY_VERIFIED` on next 16.4.5 — **not** on MAIN's 16.4.6, so these numbers belong
to `06c699ad` as it stands, not to a merged tree. L1/L2 were measured without CPU
throttling; D33 (the MAIN handover defect) is a separate, still-open item.

## 7. Handover

- **#153 author**: L1 and L2 are the blocking pair — both are reader-visible and
  both are reproducible with the committed probes. L6/L7 need the four manifests
  and a source reference that matches a shipped byte, or the files stay out.
- **#158 / BRAND**: the four unmanifested files are the queue; the webp registry is
  a good model to copy.
- **#146 / #160**: do not take #153's lock (L8); IM03/IM04 must go green before any
  merge, not be relaxed.
- **REGE**: widen CR12/I18 to read the new data modules — a scanner that cannot see
  a registry reports its assets as orphans.

## 8. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`b46d529`** (`dc003aa..b46d529`) |
| Изменено | 14 файлов, +957 / −3; в продукт ничего не внесено — раунд приёмочный |
| Комментарий #153 | `issuecomment-7321892479` (полная форма, адресат — автор) |
| Комментарий #160 | `issuecomment-7321899756` |
| Комментарий #157 | `issuecomment-7321900614` |
| Комментарий #158 | `issuecomment-7321901360` |
| Комментарий #146 | `issuecomment-7321902077` |
| Реестры | DISPOSITION **§10 (L1–L9)** + две строки блокеров, DELEGATION **§15 / A36–A40** |
| Доказательства | `round36-evidence.json`, `round36-art-hashes.json`, `round36-acceptance{.json,-probe.mjs}`, `round36-paragraph{.json,-probe.mjs}`, `round36-premium-{candidate,main}.txt`, `round36-film001-candidate.txt`, `round36-deeplink-candidate.txt`, `round36-regression-candidate.txt` |

Сервер `:3921` остановлен, выгрузка `/tmp/wt-r36` удалена (`git worktree remove`),
веток не создано. Гейты MAIN после раунда: регрессия **183/183/0**, lint **0/0**
(216 файлов) — продукт не менялся.
