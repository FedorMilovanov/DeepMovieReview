# Native VoiceOver closure on 2bfb721; journal reader migration

## Verified hosted native PASS (specific scope/revision)

Run 46226175196, `Actual AT (macos-15)` job **141232324017 passed** on `2bfb72197cba9ee690910771236864db5350bb37`. Recovered the original report through Checks publication 141234218459, validating exact revision and SHA-256 `3bef2df82348e98ac72ad4c3e26e23c8aa847d595cabe2d01fd168a31b9763e2` (139 chunks, 416799 compressed bytes). Unlike transport success alone, the actual job passed and the recovered semantic report has failures=[].

- 58 recorded actions; activeAction=null; final phase `reflow320-film-tables: screenshot recorded`; elapsed **447290 ms** under the unchanged 480000 ms deadline.
- Desktop named measurement/correction tables, actual heading/skip-link speech, native browser zoom200 and ~320 CSS px reflow completed.
- Previously missing narrow-layout portion now completes: actual scene table name/rows, `Опоры · 6 — сцена «День 10 909» collapsed summary`, native opening, evidence link, leaving table, named evidence register, observation, basis and outcome speech.
- First three chooser query durations now **7587 / 6905 / 8291 ms**, versus **66224 / 65017 / 64544 ms** in the preceding measured run. Mobile query completed in **7231 ms**. This supports the batching repair; it does not establish performance on every host or remove the need for future reruns.
- Decoded and directly inspected original `reflow320-film-tables` OS PNG: responsive evidence card, native VoiceOver focus and caption panel present. This is recorded macOS Safari at browser UI zoom, **not** iOS VoiceOver or physical iPhone testing.

The earlier docs correctly described the batching change as unvalidated at their observation time; this exact-SHA result supplies subsequent validation. It does not make overall CI green: native iOS/app-shell and other jobs still require their own results. Axe three-engine hosted PASS was separately recorded in docs/86.

## New agent work inspected, not automatically merged

Read Issue #152 comment 7250911142 and fetched actual public refs. Inspected GM-04 `7aba789` session invitation props and chapter-anchor test; inspected GM-02 `3f0bff7` analyst frame, study-entry props and kitchen anchor test changes. Their reported combined tree `17f539de82df6be3a27386af8ad21eb72d7827b2` is their test-merge result, not independently reproduced here.

They explicitly retain two tools on the same kitchen scene, with `/study` and `/session` complementing DIVE. Mechanical merge compatibility does not resolve the single-engine/single-door product contract. No merge or shared article runtime edits made; SUPER/ARCHITECT must settle integration before transplantation. Their test reports are not claimed as our validation.

## Migrate obsolete homepage reader fixtures, preserve research checks

The homepage is the agreed general-journal Observatory, not the former single-film `.heroCopy`/`.homePathsGrid`/lens-radio surface. Replace those homepage journeys with a shared actual keyboard admission check:

1. Loaded CSS, visible promise/introduction, one heading, truthful publication count, no page overflow.
2. Homepage HTML/RSC contains no later plot names or standalone source-film frames; no film article is embedded in the journal.
3. Keyboard CTA selects `#films`; actual published film card is visible and keyboard-activated.
4. Arrival has no spoiler query, exactly one safe article chapter and no ENDING comparison.
5. Hydrated journey Back restores actual journal cards, not an article under a home URL.

Keep existing no-JS scene-lenses/native disclosure/evidence-basis checks on the actual film page, rather than pretending that those controls still live on the homepage. Also keep all still/provenance/consent/table/keyboard checks. No product CSS, artwork, copy or route behavior changed.

## Executed validation and calibration failure

Live production Chromium: **21 PASS** (seven widths × no-JS/scripts-blocked/hydrated); report completed=true, failures=[] at ignored `browser-audit/journal-reader/report.json`. Every hydrated case also verifies Back restores actual cards. Separately executed retained 390px no-JS six scene readings → evidence → provenance disclosure: PASS.

The first probe passed two no-script cases then failed the hydrated card activation: the harness focused the card before CTA's scheduled journal-focus action had completed. Synchronize on real App Router hydration and actual `#films` focus before the next keyboard action, as in the previously validated Back regression. No timeout increase or runtime change; final 21 cases passed. Do not hide this first failed probe as an all-green history.

Node24 typecheck/lint, **149 infrastructure +180 domain tests passed**, diff check clean. Full legacy reader, Firefox/WebKit and native iOS were not run locally. Spoiler-bar/return-link expectations and any remaining legacy assertions are still open; no full-reader PASS claimed. Next exact-SHA CI must assess the audit changes independently of the older native PASS.
