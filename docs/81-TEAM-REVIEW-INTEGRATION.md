> **Архив MOVIE.** Сохраняем устройство исследования и проверенные приёмы. Состав команд, названия версий и назначение исполнителей устарели. Проверяй показ, статью и прежнее исследование отдельно. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# Team review → focused integration

## Sources read and reconciled

Read the current Issue #152 and PR #153 comments directly, not only earlier summaries. MAX AGENT 1 and MAX AGENT 2 are **not** GM-01 and GM-02. Read MAX1's initial assignment, identity correction, open-brand direction, two self-corrections and line review; read MAX2's current-tree/browser review and wave assignment. Later corrections take precedence over earlier assertions.

Also reread GM-01/03/05 reports and updated GM-02/04 reports. Inspected actual published code without checking out or changing another branch:

- GM-02 `bc5c4f7`: Observatory Link/focus fix, vector emblem proposal, kitchen scene projection/data.
- GM-04 `87d1e12`: now actually published on `arena/71aa156e-deepmoviereview`, contrary to the earlier remote-absence snapshots; inspected plate rendering and threshold argument/objection/uncertainty/return logic.
- ARCHITECT `47a638b`: already integrated; canonical six-act projection remains the engine boundary.

Reading another agent's report is not independent validation of its tests or screenshots. External sandbox screenshots were not fetched; actual source inspection is distinguished from direct inspection of this candidate's production screenshots.

## Decisions, not a wholesale overlay

| Work/review | Adopted or next action | Boundary |
| --- | --- | --- |
| MAX1/MAX2 + GM-02 Back defect | Reproduced, fixed, browser regression added | Only Link/focus behavior moved; no icon, emblem, palette or film-frame change bundled |
| MAX1/MAX2: first visible result is chapter 01, not locked kitchen | Accepted priority | Stop expanding mechanics while the first reader path and shared contracts are settled |
| Two SIRIUS entry implementations | Confirmed in source: public modal plus canonical route | Ask SUPER to confirm canonical route as sole public door; keep FEAR/MEMORY legacy compatibility. Do not call this fixed yet |
| GM-02 five kitchen beats, objection, source limits | Useful scene-authoring input | Do not import `/study`, control-room perspective or its schema as the agreed BONDS contract |
| GM-04 argument → objection → uncertainty → return | Useful interaction structure; object/subtitle marker separation is correct | Do not import a second `/session` engine. Its published source is now available for ARCHITECT mapping |
| GM-01 knowledge perspectives | Relevant research question | Old-main standalone Observatory/investigation would duplicate the current product |
| GM-03 Knowledge Fog / bridge | Perspective comparison useful | Its 22/47 inventory differs from current registry; no new hardcoded counts or CSS overlay adopted |
| GM-05 zoom/no-motion discipline | Keep as acceptance criteria | Do not replace general journal with a one-film issue page or equate CSS inspection with physical-device acceptance |
| MAX1/MAX2: generated previews | Remove all 41 tracked generated files (9,511,303 bytes) from candidate tip; ignore future captures; generate/upload in CI | No force push/history rewrite; earlier commits remain historical. A later approved squash can keep generated captures out of the mainline patch |
| New emblem/favicon direction | Open design space, not frozen art | Wait for chosen master/asset contract; do not silently substitute GM-02's inline drawing or make a favicon from an unreadable 16px raster |

## Back defect: observed red → green

Added hydrated history coverage before changing runtime. Against the previous production build it failed at **320 px**:

```
Back must restore journal DOM, not just its URL
actual #films count: 0, expected: 1
```

Adapted only GM-02's router-owned fragment navigation and journal focus. Cancel pending focus work on repeated activation and unmount; preserve modified-click behavior and all existing art/video/motion gates. No document reload workaround or alternate router added.

Final `scripts/canonical-reader-audit.mjs` production result: **77 passing journeys**:

- Seven hydrated viewport journeys: keyboard CTA to `#films`, actual focus, film card, Back restores journal DOM/cards and removes article DOM, Forward restores article, Back and repeat entry work.
- Existing 70 journeys: seven viewports × five consent levels × no-JS/scripts-blocked.

A first post-fix probe sampled focus immediately after URL commitment, before the requested animation frame; corrected the test to wait for the actual focus condition (same fixed 10-second scenario timeout). Full 77-case runner then passed, and passed again after adding capture output. This is not a native AT pass or a full old-reader pass.

Directly inspected final restored-journal screenshots at 390 and 1440: actual film selection, not film DOM under a home URL; responsive illustration/card and general-journal copy intact. Outputs now live in ignored `browser-audit/canonical-reader/`.

Both investigation runners also passed on the new production build: seven-size SIRIUS and five further acts, decision/battle/no-JS checks, consent/downgrade/reset/legacy checks. Typecheck, lint, style contract, 144 infrastructure + 180 domain tests and production build passed.

## Exact-tree CI and evidence

The existing workflow previously ran only for main pushes or PRs targeting main; this integration branch therefore had no full hosted CI. Enable the same unchanged suite on pushes to **this exact candidate branch**. No push to PR #153's different branch; no replacement PR or branch created.

Add a production evidence step before the older observer/reader block, running the two investigation runners and canonical reader, and upload `investigation-<exact SHA>` with `if: always()`. New captures and reports are generated, not copied from old screenshots. Existing observer, full reader, accessibility, native AT and security gates remain enabled and their failures remain failures. This does not yet implement MAX2's proposed separate a11y job.

MAX2's statement that app-shell necessarily fails at observer calibration is revision-dependent: on the previously inspected `06c699a` run, calibration had succeeded and later reader assertions failed. Zero axe violations from a selected local set do not prove that every accessibility state or the full CI job passes. Use the new exact-SHA run, not either report's borrowed result.

PR #153's head cannot be changed from this session by pushing its other branch: work is restricted to `arena/b698036e-deepmoviereview`. Coordinator must integrate this candidate using their owning session after reviewing exact-tree CI. Also correct PR wording to `/films/[slug]/article` → canonical film route, not a nonexistent root `/article`.

## Source-link contract caution

Agree that readers should reach a document beside a claim when a genuine source URL exists. Do **not** attach BFI/ASC links to all 53 film observations merely to make a counter nonzero: production interviews support production claims, not automatically independently observed frames/subtitle attribution. Public bibliography, viewed-master provenance and unverified audio are different bases. ARCHITECT should map valid relations and keep honest absence where no public document is recorded. No invented URL, reproduction permission or verification metadata added here.

## Still open

- SUPER: settle the single public SIRIUS door, first-chapter plate/protocol/objection treatment and brand master.
- ARCHITECT + scene authors: agreed BONDS mapping, three viewer positions, source-level limits, rights-off replacement and return paragraph.
- Hosted CI result on the new candidate is not known until it runs. Native iOS/VoiceOver failures remain open; no deadline inflation or reclassification by engineering.
- Older committed capture objects remain in branch history; removal from the tip is not a claim of a historical purge.
