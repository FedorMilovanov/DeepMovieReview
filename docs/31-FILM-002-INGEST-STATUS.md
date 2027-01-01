> **Архив MOVIE.** Состояние на дату исследования. Актуальный состав проверяй через `node scripts/canonical-inventory.mjs`. Условия перехода к публикации остаются в [AGENTS.md](../AGENTS.md). В b08a8c2f у «Форсажа» 32 записи, все 14 оценок сцен черновые. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# DeepMovieReview — Film 002 Ingest Status

> Film: **The Fast and the Furious (2001)** / «Форсаж»
> Status: **draft research ingest (SECONDARY_SOURCES tier)**
> Date: 2026-09-12
> Methodology: same edition-lock rules as Film 001 (`29-FILM-001-INGEST-STATUS.md`)

## 1. Current boundary

Film 002 entered the registry as a real `draft` package assembled in the
research tier. It is **not** a published analysis.

The repository currently knows:

- the selected title / year / director (Rob Cohen) and screenwriter history
  (Gary Scott Thompson / Erik Bergquist / David Ayer, from the May 1998
  *Vibe* article "Racer X" by Ken Li);
- production metadata and reception (budget $38M; worldwide gross ~$207–213M
  depending on the catalog; Rotten Tomatoes 53–56%, Metacritic 58/100);
- Russian distribution facts (premiere 2001-10-18, distributor East-West);
- a documented target edition: the 2003 "Tricked Out Edition" DVD
  (Universal), which carries the prequel short «The Turbo Charged Prelude»;
- a machine-validated research-tier draft: fourteen DRAFT scenes, twenty-seven
  secondary-source evidence records, all fourteen module kinds.

The repository does **not** yet know:

- the exact editorial master identity actually used for analysis;
- measured playback duration of that exact master;
- canonical scene timestamps;
- anything verified against the finished film.

## 2. Edition note

Runtime listings disagree within ordinary rounding: 106 min is the catalog
consensus (IMDb, Wikipedia, RU catalogs); Roger Ebert's 2001 review lists
101 min for the cut he saw. As with Film 001, that variance is exactly why
the package carries no canonical timestamps: every scene bound in the draft
is a secondary-source estimate pending the master lock.

## 3. Research tier rules

Film 002 uses the same `SECONDARY_SOURCES` research tier as Film 001
(`29-FILM-001-INGEST-STATUS.md` §7):

- scenes stay `DRAFT` until the master is locked;
- every evidence record cites at least one secondary source
  (transcripts, plot documentation, production history, reception, RU
  distribution records, car-culture references);
- evidence must not cite the target `film-edition` source;
- the tier cannot survive publication or a `LOCKED` edition.

## 4. Scene inventory zones (draft)

Night hijacking · cover legend ("Brian Earl Spilner") · first street race ·
police raid rescue · Little Saigon / Eclipse destruction · backyard barbecue
and grace · garage confession (Charger, Kenny Linder, "quarter mile at a
time") · Supra rebuild / Ferrari · date with Mia · SWAT raid on Tran ·
Race Wars (Jesse's bet, Tran's accusation) · the armed-driver heist and
Brian's reveal · Jesse's death · quarter-mile duel and the keys.

These are inventory targets for the locked-master pass, not canonical
evidence.

## 5. Publication gate

Identical to Film 001 (`29-FILM-001-INGEST-STATUS.md` §6): no status change
to `published` before the exact edition is locked, timestamps measured and
re-verified, integrity/spoiler/publishable-field gates green, independent
review of the biblical synthesis, and a deliberate launch decision.

## 6. Depth pass (2026-09-12)

Second research-tier assembly pass over the Film 002 draft:

- evidence +5: Edwin's street code («it's how you race your car»), Jesse's
  car-gods grace (verbatim), Point Break lineage (Neptune's Net), the
  Asian-American roots of the import scene (LA Times), and the practical
  filming facts (Mic Rig, 78 wrecked cars);
- third relationship arc — «Brian and Mia: love under the legend»;
- moral ledger +2 events: the Vince rescue (VIRTUE, Dom and Brian together)
  and Brian's fatal shooting of Tran (MIXED, severity SERIOUS);
- SUBSTANCE_RISK family observation (Corona as a belonging ritual);
- biblical lens deepened: Judges 21:25 as the street-code epigraph,
  1 Timothy 5:8 affirming Dom's (real) provision, Proverbs 13:11 on the
  foundation, the film's own car-gods joke read as the idol named by the
  text itself;
- final-synthesis qualification now carries the NHTSA consequence line
  (135+ deaths in "possible race" crashes in the release year).
