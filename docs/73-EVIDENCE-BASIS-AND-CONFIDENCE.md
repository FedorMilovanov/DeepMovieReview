# Evidence basis and confidence — the measured gap (2026-11-29)

> Numbered 77 until 18:40Z on 2026-11-29. Three branches had independently
> written a `docs/77` (`GOLD-SOURCES-20261129`, `INVESTIGATION-ARCHITECTURE-CONTRACT`
> and this one) and 78–81 were claimed twice each; none of that is a git
> conflict, so every «see docs/77» written before the merge would have become
> ambiguous after it. 73 was free on all 26 branches, and a free hole is safer
> than the next number, which is where new documents land. `tests/docs-numbering.test.ts`
> keeps one number answering for one document from here on.

`docs/03-RATING-METHODOLOGY.md` §21 states the rule the registry is supposed
to follow: *confidence depends on evidence clarity, not editor intensity.*
Until the review basis existed there was no way to check that statement, so
nobody did. Now there is, and on the published film the rule currently fails
in 43 of 44 claims.

This document records what is measured, how to reproduce it, and what was
decided about it. Since 2026-11-29 the six open questions have answers
(comment 7256944353); §8 lists them and what each one changed. It still
decides nothing about the data: no stored value has been rewritten, and the
gap is published beside the stored grade rather than typed over it.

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

An **approximate anchor is a ceiling, not a step**: if the examined second may
not be the cited second, the record cannot read better than `LOW`, however
well signed the check was. Under today's unsigned ledger the ceiling and a
step give the same answer; they part company the day the ledger starts
signing.

No basis recorded yields `null`, never `LOW`, and so does `pending` — a result
the ledger never recorded. An unexamined record is unknown, not weak, and
reading «we did not look» as «we looked and it was poor» is the same lie in
the other direction. `refused` is not in that company: a refusal is a result,
and it sits at the bottom of the scale rather than off it.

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
| `the-truman-show` | published | 44 | 53 records, 53 examined | 43 overstated, 1 agrees, 0 ungradable |
| `the-fast-and-the-furious` | draft | 44 | 32 records, 0 examined | 44 ungradable; 42 of the 44 claims are typed `HIGH` |
| `pilot-film` | fixture | 17 | 6 records, 0 examined | 17 ungradable |
| `second-fixture` | fixture | 1 | no register | 1 ungradable |

The 43 overstatements on the published film are 25 `HIGH → LOW`,
15 `HIGH → MEDIUM` and 3 `MEDIUM → LOW`. They are spread across every module
kind that carries a claim, so this is not one author's habit. (Before the
approximate-anchor ceiling the same register read 42: 23 / 17 / 2.)

One record in the published film is cited by nobody — `truman-ev-ferry` — and
three in Film 002. A loose end, not an error, and listed rather than
forbidden.

The 44 claims sit in nine module kinds: `moral-analysis` 10, `craft` 8,
`family-youth` 8, `teaching-signals` 8, `permission` 6, and one each in
`meaning`, `decision`, `final-synthesis` and `autopsy`. Two of those kinds —
`permission` and `autopsy`, seven claims — state a confidence their view never
prints, so the reader never sees the grade the audit disputes. The rest print
it, and every printed grade carries the ledger's reading beside it.

Until this breakdown was checked against a second count, the report named
modules that do not exist: `kind` is not reserved for modules in this data (a
craft pressure assessment carries `kind: "EMPATHY"`, an article paragraph
`"paragraph"`, a scene `"FICTIONAL"`), and the walk adopted any nested `kind`
it passed. That mislabelled 135 rows across the registry and printed
`14× FICTIONAL` in a line an editor was asked to act on. Attribution is now
positional — only a direct child of `pkg.modules` names a module — and a test
asserts that every reported kind is a module that exists.

### The derived grade is a grade — and it has left the page elsewhere

`arena/e81caa50` (`957bcb0`) took the primitive built here and removed the
stored grade from the film page entirely, printing what the ledger holds
instead: «опоры прочитаны: 2 записи», «основа проверки не записана в журнале»,
«на этом таймкоде проверка не записана: 1 из 6 записей». It also stopped
printing the derived grade, on the ground that «проверки дают: низкая» rebuilds
the scale the change exists to remove.

That reading is right, and this document accepts it. Ruling 7256944353 asked
for «нейтральная строка («проверка не записана») без красного и без иконки
тревоги» — an address, not a score — and its fourth answer refuses to turn
reading into a dashboard. A derived grade is a grade: it is the same word in
the same vocabulary, merely computed by a different author.

Accepting it has a consequence that the ruling makes explicit elsewhere, and
it is the reason this file does not simply defer. The 43 overstatements are
exempt from `--strict` **because they are published** — «разрыв, видимый
только в приложении на 42 строках, для читателя не существует». A page that
prints no stated grade publishes nothing, so the exemption lapses the moment
the last grade leaves the page. `overstatementsAreHiddenFromReaders` checks
exactly that, and `--strict` then reports the 43 rows as a defect with the two
ways out: fix the stored grades, or print them again.

Measured on a merge of both branches, resolved and built: 200/200 tests,
`npm run build` 18/18, and the film page prints **46 readings and zero
grades** at `FULL` (45 read, 1 unrecorded) — against 37 readings and 37 grades
here. The merge needs one decision and three test edits, not seven code
conflicts; the three tests are where the two readings of the ruling are
written down.

### Two corrections from ENG's independent review

ENG re-ran `a0979720` from a detached archive (202/202) and checked the
buckets row by row rather than by total (7259293256). Both findings were
right, and both are fixed in the commit that follows.

**Counts are not membership.** The old test asserted `approximate <= low`.
That inequality survives an approximate region reading MEDIUM as long as some
unrelated LOW row keeps the totals apart — which is the exact failure the
bucket exists to detect, since ruling 7256944353 q2 caps an approximate anchor
at LOW. The subsets are now compared by path: `articleEvidenceRows` exports
the rows, and the test reports the offending path. A mutant that promotes one
real approximate row to MEDIUM while demoting a MEDIUM row to LOW — totals
unchanged — passes the old assertion and fails the new one.

**A floor on a defect punishes the fix.** `approximateSingleRecord > 0` was
asserted against the register. If a re-check ever pins every approximate
anchor to a frame, that count becomes 0, which is the records improving, not
an editorial decision to hide notes; the build would have gone red for it.
Non-emptiness is now proved on a fixture through `articleReadingPressureOf`,
a pure function over rows, and production carries ceilings only. Verified by a
mutant that clears `approximate` everywhere: the suite stays green.

### The caveat question is a cut line, not a yes/no

Whether the article carries a neutral note beside the thesis has been argued
as a binary. It is a choice of threshold, and the thresholds differ by a factor
of five. Truman, FULL, counted from the audit's own walk:

| cut line | regions | what the reader would meet |
|---|---|---|
| every region citing evidence | 115 | ~1.4 notes per paragraph (84 rendered) |
| records read LOW | 78 | ~1 per paragraph |
| LOW resting on a single record | 54 | |
| anchor marked approximate | 31 | all of them read LOW |
| approximate *and* a single record | 23 | the narrowest honest set |

Spread by level the approximate bucket is **cumulative** NONE 1 · MINOR 9 ·
MAJOR 20 · ENDING 26 · FULL 31 — what a reader at that level actually reaches.
(An earlier version of this table printed 1 · 8 · 11 · 6 · 5, which are the
*additions* each level makes; ENG caught the ambiguity in 7259293256.) A
reader at the default level would meet one note, not a dashboard. That matters, because ruling 7256944353 rejected «61 абзац с
бейджами» for teaching the reader to scan by colour; it did not reject a note
where the record is thin.

The approximate bucket is the one with a ruling already behind it: question 2
of the same ruling fixed an approximate anchor at a LOW ceiling, since the
moment was never confirmed frame by frame. That is a fact about the record
which a reader of the sentence has no other way to discover — unlike «the
check was mediated», which the source line already says.

`articleReadingPressure(pkg, level)` returns the buckets and the report prints
them, so the decision is taken against numbers rather than adjectives. The
suite holds each ceiling, proves the buckets nest, and asserts the narrowest
is not empty — a cut line that selects nothing is the appendix answer wearing
a different name.

### The article's missing reading costs one prop

Validated against MAX2's current head `9a652a0` in a merge worktree (resolved,
built, rendered, then discarded). The merged page at FULL prints 46 readings,
0 grades, 45 `read` + 1 `unrecorded` — unchanged by the rebrand. The article
surface there prints **1** reading, where this branch prints 0, and the whole
difference is a single prop:

```
this branch   <DecisionModuleView module={module} />
9a652a0       <DecisionModuleView module={module} context={{ evidenceById }} />
```

`ClaimLedgerNote` returns null without the register, so the mount exists on
both branches and prints on one. Two consequences. First, the contract ENG
asked MAX1/SUPER for is cheaper than the debate suggests on at least one
surface: the article already composes a reading-capable module view. Second —
and this is a defect in the previous round's test, not in anyone's branch —
the staleness tripwire walked `src/components/film-article/**` only, and
`DecisionModuleView` lives in `src/components/film-modules/module-components.tsx`.
A directory-scoped walk cannot see the component the article imports.

The walk now follows the article's imports one hop and counts *wired* mounts,
not mentions. Proved by applying MAX2's one-line change here: the suite fails
and asks for a re-measurement rather than passing on a premise that has moved.

### Two surfaces, and the exemption lives on only one of them

ENG confirmed (7258619791) that the closed appendix is deliberate: the article
is the reader's surface, the dossier is an appendix behind a summary. That
splits a question rounds 17 and 18 had been answering with one number. A claim
can be published on one surface while its reading is printed on another.

Measured on this branch, `/films/the-truman-show/article`, `next start` with
`<script>` stripped:

| level | paragraphs rendered | readings printed | stated grades |
|---|---|---|---|
| NONE | 5 | 0 | 0 |
| MAJOR | 35 | 0 | 0 |
| FULL | 84 | 0 | 0 |

Against that, the dossier page prints 37 readings at FULL. So «the grades are
published», the sentence round 17 leaned on to spare 43 overstatements, is
true of the package and false of the surface a reader is sent to. The article
publishes **4 / 18 / 49 / 103 / 115** evidence-citing regions as the spoiler
level rises, and the reader is told nothing about any of them; their computed
reading is 78 LOW and 37 MEDIUM.

`articleSurfaceReach(pkg, level, readingsRendered)` records this, and the
third argument is a measured count rather than a flag on purpose: the first
version took «does the article render the note component» and set coverage to
100% when true — a mutant inserting one `<ClaimLedgerNote>` into the verdict
passed. A component present in a tree says nothing about how many claims it
accompanies, since it renders nothing for a claim that cites none.

This is a ratchet, not a gate, and the report prints it without failing:
whether the article should carry neutral notes is the contract ENG asked
MAX1/SUPER for, and `--strict` may not decide an open editorial question. What
the suite holds is the number, per level, so the count cannot grow quietly —
and an `assert.fail` fires the day a component under `src/components/film-article`
starts rendering a reading, because the measurement behind the 0 is then stale.

### A stored identifier is reader-facing text

`SourcesMethodModuleView` prints four stored strings verbatim —
`methodologyVersion`, `editorialRevision`, `analyzedEdition`,
`lastReviewedAt`. That makes an identifier written for machines into a line a
reader sees at every spoiler level. Three packages carried
`deepwaters-method-v1`, so the served page said «Методология:
deepwaters-method-v1» long after the edition stopped being called that.

MAX2's rebrand guard (`9a652a0`, test «the publication's name is written once»)
was written for precisely this failure — a rename found by search is a rename
that will be half-done — and it still missed this one, because it looks for the
name as prose (`/\bDeep Waters\b/`) and the survivor was a slug: lowercase,
unspaced. Both branches shipped it.

The fix is not to spell the new brand into the data, which only buys time until
the next rename. The published packages now carry `editorial-method-v1` — the
documented meaning of the field (`docs/24`: editorial/rubric rules), with the
`-v1` lineage intact — and the test in `tests/evidence-reliability.test.ts`
bans *any* publication name in those four printed fields, reading `SITE_NAME`
from the identity module a merge brings in (src/data/site-identity.ts on
`arena/e81caa50`, absent here), so
`caustics-method-v1` fails too.

Scope stops at `filmPackages`. The frozen research draft keeps
`deepwaters-method-v1` because that is what it said when it was frozen; a
rebrand renames what is published, not what is archived. Rendered check after
the change: `deepwaters` 0 at NONE and FULL, the method line reads «Методология
editorial-method-v1».

### A closed appendix is the same hinge a second time

ENG's head `39ff63c` wraps the entire dossier — hero, scene table, evidence map
and all analysis modules — in `<details class="sectionShell filmReadingAppendix"
id="film-evidence-appendix">` with no `open` attribute. Rendered and measured
(`next start`, script-stripped), the closed element holds **18 analysis modules
and 27 stated grades**; outside it the page keeps exactly one `<h1>` and zero
grades. GM-05's relay of `isVisible()=0` on all five spoiler levels is therefore
a property of the markup, not of a timing race.

That is the hinge this file already turns on, arriving from the other side.
Round 17 gated *whether a grade is printed at all*; a disclosure that is shut by
default prints it to no one. The ruling's own words settle it: «разрыв, видимый
только в приложении на 42 строках, для читателя не существует». A grade filed
behind a summary a reader never clicks is that appendix.

The branch that owns the shell has to decide whether to open it; what this
branch owes is a check that fails loudly if the ledger notes land inside it
after a merge. `tests/evidence-reliability.test.ts` walks every `.tsx` under
`src/app` and `src/components` for `<ClaimLedgerNote` and `<FilmModuleList`
nested in a closed `<details>`, following the indirection ENG actually uses (the
markup is built into `const dossier` and the const is placed inside the
disclosure 126 lines later). Today it passes on this branch — the notes sit in
the open page — and the mutant that files the module list behind a summary
turns it red.

### What a reader can actually reach

A stated grade reaches the reader only if the spoiler level reveals its module
*and* that module's view prints it. Both halves have been miscounted in review,
so both are now computed by `statedConfidenceReach` and printed by the report:

| Level | Grades printed |
| --- | --- |
| `NONE` | **1** |
| `MINOR` | 7 |
| `MAJOR` | 17 |
| `ENDING` | 33 |
| `FULL` | 37 |

Of the 44 claims, **7 state a grade no view prints** — `permission` 6 and
`autopsy` 1, whose views show a narrative state and a set of anchors instead.
That list is not maintained by hand: the regression suite renders every module
twice, once with every confidence set to `HIGH` and once to `LOW`, strips the
ledger's own notes and diffs the markup. A view that prints the grade cannot
render identically for both.

Of the 37 printed grades the ledger **contradicts 36 and confirms 1**. The
shape of it matters as much as the count: in reading order the page states the
same grade **15 times in a row** (from `craft` through `final-synthesis`), each
time with the ledger disagreeing underneath. Verified against the rendered
page, not only the data — 37 notes, 33 `высокая` and 4 `средняя`, longest run
15.

### The graded claims are the smaller half

A claim is an object that states a confidence. The published film contains 44
of them and **194 further statements that cite evidence and state no
confidence at all**: 115 in the article, 15 relationship events, 15 decision
facts and goods, 14 comparison cells, 12 character profiles, 9 story beats, 6
scene readings, 4 autopsy anchors and a scattering of module summaries. Read
by the same rule they come out 131 `LOW`, 62 `MEDIUM` and **one that cannot be
read at all**: the ENDING story beat `truman-story-exit` cites six records,
and `truman-ev-boat` is `pending` — the ledger recorded no check at that
second.

Counting them requires reading every shape a citation is written in. There are
five — `support`, a named `…Support` beside it, a bare `evidenceIds` on an
article row, a singular `evidenceId` on an anchor or legacy correction, and
`counterevidenceIds` — and an audit that knew only the first reported three
records as cited by nobody while a module summary and an article correction
were leaning on two of them.

They are not defects — nobody decided these surfaces should be graded. But a
report that counted only the graded claims would be describing a third of the
building, and the prose the reader actually reads is the part left out. The
audit therefore counts them, and the guard that matters applies to all 238: on
a published film no supported statement may rest on a record nobody examined.
Every one of the 53 records has been examined, so that holds literally; the
one statement with no readable grade rests on a record that *was* examined and
found to hold no check at the cited second, which is a different sentence and
is printed as one.

## 4. The question, and the answer it got

The gap could be closed in one of two ways, and the choice was editorial:

- **Replace.** Rewrite the stored values from the derived ones. The published
  film would then read 28 `LOW` / 16 `MEDIUM` / 0 `HIGH`, and Film 002 would
  have nothing to write at all until its 32 records are examined.
- **Show beside.** Keep the stated value and publish the derived one next to
  it. The distance stays visible per row and closes by itself the day checks
  start recording who ran them and when.

**Answered on 2026-11-29: show beside** (7256944353). Replacement would be a
change of editorial policy wearing the clothes of a data cleanup — the derived
values are not a re-measurement, they are this module's reading. And beside is
not enough on its own: a gap visible only in an appendix does not exist for
the reader, who reads the thesis and not the register. So
`src/components/claim-ledger-note.tsx` prints the reading next to the stated
grade at the claim itself, in the same neutral type, with no colour and no
alarm icon. On the published film that is 37 printed readings — every stated
confidence the page shows.

Seven of the 44 graded claims never print their grade at all (six permission
assessments and the autopsy module), so there is nothing to print a reading
beside; the gap those seven carry is invisible to the reader in both
directions.

`tests/evidence-audit.test.ts` keeps the ratchet: the number of overstated
claims on a published film may fall but not grow.
Both answers make it fall, so the guard is neutral between them; what it
forbids is a new `HIGH` typed over records that do not carry it. It was
re-based from 42 to 43 when the approximate-anchor ceiling arrived: a decision
may move the number, a drift may not.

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
never established. All seven state the reason in `note`. Since 7256944353
(question 2) an approximate anchor caps the record at `LOW` and says so at the
thesis — «момент указан приблизительно, не отдельным кадром» — instead of
hiding in a disclosure. The price: three claims moved one step weaker, one of
which had been among the two that agreed.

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
claim citing an unexamined record, an id the register lacks, a basis that
contradicts itself, or a published record no statement cites. The 43
overstated claims are deliberately not in that list — the answer in §4
publishes that gap instead of hiding it, and an exit code should not argue
with an editorial reading. Neither is the one unreadable statement: «проверка
не записана» is the true thing to print, not a failure.

Today it exits 1 with one line:

```
the-truman-show: 1 published records nothing cites (truman-ev-ferry) — move to the research layer or declare them held in reserve
```

That is a data change, in a file this lane does not write.

## 7. What is not decided here

- No value in `src/data/films/**` is rewritten.
- `truman-ev-ferry` is still published and still cited by nobody, which is now
  a `--strict` defect by ruling rather than a loose end.
- `reviewer` and `date` are still not recorded for new checks; every one of the
  53 bases reports both as unrecorded, which is why no claim can reach `HIGH`
  honestly today.
- The publish gate in `src/lib/film-package-integrity.ts` is untouched. The
  status-bound guard lives in the test suite instead.

## 8. The six questions, answered

Ruling 7256944353, with what each answer cost when it was applied.

| # | Question | Answer | What changed |
| --- | --- | --- | --- |
| 1 | Replace the stored grades, or show the derived one beside them? | Show beside — and at the claim, not in an appendix | 37 readings now printed on the page; no stored value touched |
| 2 | Should an approximate anchor cost a step? | A ceiling of `LOW`, not a step, and named at the thesis | 3 claims moved one step weaker; overstated 42 → 43 |
| 3 | Is `pending` weak or unknown? | Unknown — `null`, not `LOW` | 1 statement now reads «проверка не записана»; the price was not zero, as I had reported |
| 4 | Should the article carry grades? | No; the guard holds the line instead | nothing to build; 115 article paragraphs stay ungraded by design |
| 5 | What about records nothing cites? | Out of the published package, or declared reserve in the data | `--strict` now fails on `truman-ev-ferry` |
| 6 | `inherited-from-self` | Already withdrawn in `8a6bbda`; add a test for a split that loses its parent | the declaration behind the exemption is now checked |

Question 3 deserves its own line, because I got it wrong twice. I reported
that `pending` cost nothing because `truman-ev-boat` was cited by no graded
claim. It is cited — by the published story beat `truman-story-exit`, which
states no confidence, which is exactly why it never appeared in the claims
table I was reading. «Cited by no graded claim» and «cited by nobody» are not
the same sentence, and the audit had been printing both numbers since
`bdeaa0a`.
