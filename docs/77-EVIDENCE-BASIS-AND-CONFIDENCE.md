# Evidence basis and confidence — the measured gap (2026-11-29)

`docs/03-RATING-METHODOLOGY.md` §21 states the rule the registry is supposed
to follow: *confidence depends on evidence clarity, not editor intensity.*
Until the review basis existed there was no way to check that statement, so
nobody did. Now there is, and on the published film the rule currently fails
in 42 of 44 claims.

This document records what is measured, how to reproduce it, and which
question is open. It decides nothing about the data: no stored value has been
rewritten.

## 1. Two axes, because one word carried two answers

`src/lib/evidence-reliability.ts` reads a review basis twice:

- **`source`** — how far the examined material sits from the film itself:
  `direct` (frames of the master or of a supplied clip), `mediated` (the
  edition's subtitle text, a participant's own account), `reported` (somebody
  else's writing, production paperwork).
- **`information`** — how much the recorded check actually settles, on three
  steps rather than a percentage, because three steps are what the ledger can
  support and a finer number would be invented precision.

Confidence derives from `information` alone. Distance from the film is
reported beside it, never folded into it: a frame nobody signed and a
stranger's retelling are both weaker, and not in the same way. A missing
signature costs exactly one step and never the floor — an unsigned look at the
picture is still a look at the picture.

No basis recorded yields `null`, never `LOW`. An unexamined record is unknown,
not weak, and reading «we did not look» as «we looked and it was poor» is the
same lie in the other direction.

## 2. Claims are graded by their weakest record

Stored `confidence` fields are claim-level: each sits beside a `support`, not
inside an evidence record. `claimReliability` in the same module reads every
cited record and lets the **weakest** one set the grade, because a claim is not
as strong as its best support — one unverified leg is enough to make the whole
thing wobble. Counter-evidence is counted and handed back, never subtracted:
what a contradiction does to a claim is an editorial judgement, and a function
that quietly took a step away would be making it in the dark.

## 3. What the registry actually says today

Reproduce with `npm run audit:evidence` (add `--claims` for every row,
`--json` for the raw report):

| Package | Status | Claims | Register | Verdict |
| --- | --- | --- | --- | --- |
| `the-truman-show` | published | 44 | 53 records, 53 examined | 42 overstated, 2 agree, 0 ungradable |
| `the-fast-and-the-furious` | draft | 44 | 32 records, 0 examined | 44 ungradable; 42 of the 44 claims are typed `HIGH` |
| `pilot-film` | fixture | 17 | 6 records, 0 examined | 17 ungradable |
| `second-fixture` | fixture | 1 | no register | 1 ungradable |

The 42 overstatements on the published film are 23 `HIGH → LOW`,
17 `HIGH → MEDIUM` and 2 `MEDIUM → LOW`. They are spread across every module
kind that carries a claim, so this is not one author's habit.

One record in the published film is cited by nobody — `truman-ev-ferry` — and
three in Film 002. A loose end, not an error, and listed rather than
forbidden.

### The graded claims are the smaller half

A claim is an object that states a confidence. The published film contains 44
of them and **194 further statements that cite evidence and state no
confidence at all**: 115 in the article, 15 relationship events, 14 comparison
cells, 12 character profiles, 11 decision facts and goods, 9 story beats, 6
scene readings, 4 autopsy anchors and a scattering of module summaries. Read
by the same rule they would come out 103 `LOW` and 91 `MEDIUM`.

Counting them requires reading every shape a citation is written in. There are
five — `support`, a named `…Support` beside it, a bare `evidenceIds` on an
article row, a singular `evidenceId` on an anchor or legacy correction, and
`counterevidenceIds` — and an audit that knew only the first reported three
records as cited by nobody while a module summary and an article correction
were leaning on two of them.

They are not defects — nobody decided these surfaces should be graded. But a
report that counted only the graded claims would be describing a third of the
building, and the prose the reader actually reads is the part left out. The
audit therefore counts them, and the guard that matters applies to all 148: on
a published film no supported statement may rest on a record nobody examined.

## 4. The open question

The gap can be closed in one of two ways, and the choice is editorial:

- **Replace.** Rewrite the stored values from the derived ones. The published
  film then reads 25 `LOW` / 19 `MEDIUM` / 0 `HIGH`, and Film 002 has nothing
  to write at all until its 32 records are examined.
- **Show beside.** Keep the stated value and publish the derived one next to
  it. The distance stays visible per row and closes by itself the day checks
  start recording who ran them and when.

Neither is implemented. `tests/evidence-audit.test.ts` holds a ratchet instead:
the number of overstated claims on a published film may fall but not grow.
Both answers make it fall, so the guard is neutral between them; what it
forbids is a new `HIGH` typed over records that do not carry it.

A second guard ties coherence to the publication status rather than to a film:
a published package may not carry a claim whose records nobody examined. Film
002 states `HIGH` on 42 claims over an unexamined register, which is legitimate
in a draft and a lie in print.

## 5. The register read against itself

`auditEvidenceBasis` in `src/lib/evidence-audit.ts` checks each basis against
the other statements the same basis makes — observations against listed frame
times, listed times against the examined window, the cited second against
both, the declared anchor relation against what the times imply, an
approximate time against the reason recorded for it. A grade computed from an
incoherent check means nothing, so the incoherence is found first.

On the 53 published records there are **no findings**.

Two shapes are deliberately **not** findings, and the second of them was one
for two commits before the data was read properly:

- `truman-ev-rain` names a `refusedAncestor` the register does not contain. A
  refused formulation is refused precisely so that it is not published.
- `truman-ev-boat` declares `inheritedFrom: "truman-ev-boat"`. This was
  reported as a record split from itself. It is not. The canonical registry
  declares `split: { "truman-ev-boat": ["truman-ev-boat",
  "truman-ev-setting-sail"] }` — a split keeps the parent's id for the child
  that inherits its anchor, so the field states something true: the check
  belongs to the research-era compound record, not to the cited second. The
  same pass is why the record reads `pending` and why the page says «общая
  основа родительской записи, не отдельная проверка». A check that calls a
  declared shape a defect teaches its readers to skip it, so the code was
  removed rather than exempted.

One type comment is narrower than the data. `windowApproximate` is documented
as a derived clip's manifest detail, but seven records carry it and three of
those examined master frames on a nominal grid second whose exact PTS was
never established. All seven state the reason in `note`. Whether an
approximate anchor should also cost a step of `information` is an open
question; today it costs nothing.

## 6. Where the guard lives today, and where it stops

`src/lib/film-package-integrity.ts` is the publish gate, and it is stricter
than one might assume. It already refuses a package whose evidence cites an
unknown source id, whose record names a scene the registry does not contain,
whose real-film record has no canonical `sceneId`, and whose published
permission assessment or autopsy carries no confidence at all.

What it never does is look at the review basis. The words `basis`, `material`,
`outcome` and `unrecorded` do not appear in that file. So the gate asks whether
a confidence **exists**; nothing asks whether it is **earned**. That is the
whole of the gap this document describes, stated as a boundary:

| Already gated | Not gated by anything |
| --- | --- |
| a record cites a known source | the check behind the record is coherent |
| a record names a real scene | the stated grade matches what the records carry |
| a published autopsy has *a* confidence | that confidence is the right one |

Nothing here is duplicated into the audit. Scene and source coherence are
measured and found clean — 53 records, 21 scenes, no record outside its
scene — but they are not re-checked, because a second gate saying the same
thing is a second gate to keep in sync.

`npm run audit:evidence --strict` refuses a defect, not a disagreement: a
supported statement resting on an unexamined record, an id the register lacks,
or a basis that contradicts itself. The 42 overstated claims are deliberately
not in that list — until the question in §4 is answered, failing on them would
only mean «the question is still open», which no exit code should say. Today
it reports nothing and exits 0 — the four published packages hold no defect
under that definition, and the 42 overstated claims remain the open question
they always were.

## 7. What is not decided here

- No value in `src/data/films/**` is rewritten.
- `reviewer` and `date` are still not recorded for new checks; every one of the
  53 bases reports both as unrecorded, which is why no claim can reach `HIGH`
  honestly today.
- The publish gate in `src/lib/film-package-integrity.ts` is untouched. The
  status-bound guard lives in the test suite instead.
