> **Архив MOVIE.** Сохраняем устройство исследования и проверенные приёмы. Состав команд, названия версий и назначение исполнителей устарели. Проверяй показ, статью и прежнее исследование отдельно. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# SIRIUS: engineering integration wave 1

> Evidence storage update: `assets/previews/*` references below are historical capture locations, no longer tracked. New runs write to ignored `browser-audit/` and CI publishes `investigation-<exact SHA>` artifacts. See docs/81-TEAM-REVIEW-INTEGRATION.md.

## Integrated, not a replacement product

Working branch: `arena/b698036e-deepmoviereview`. PR #153 `d14a00e` and ARCHITECT `aab4088` merged locally. Ownership and compatibility boundaries posted in PR #153 before shared-route edits. Homepage, Observatory art/video, emblem, article view and global styles remain unchanged. The previous prototype exists only in a reverted historical checkpoint.

`/films/[slug]/dive` now obtains content through the film registry and `projectFilmInvestigation`. `FilmQuestEngine` receives only the projected contract; it does not build another evidence database or quest schema. Production sources, illustration and master aggregate measurement resolvers are supplied on the server. The existing stills availability policy is passed to the projector. The server keys the client boundary by film, spoiler level and active act, preventing an open evidence panel from retaining the previous request's content across a spoiler downgrade.

## Reader experience implemented

- Single SIRIUS act: canonical question, optional critical still with timecode/usage limits, original registered editorial art and a text-equivalent epistemic diagram.
- Initial hypothesis → three channels of verification → epistemic classification → six lenses → counterreadings and challenge conditions → production context → revised hypothesis and personal reflection.
- Hypotheses have no correctness score. Classification shows the editorial type and rationale only after reader input; this is distinct from scoring agreement with an interpretation.
- Contextual evidence dialog on desktop / bottom sheet on mobile, shared `EvidenceBasisLine`, dossier link, Escape, explicit Tab wrapping and restored trigger focus.
- Native details disclosures preserve substantive channels, lens readings, production context and objections without scripts. Interactive inputs remain disabled before state restoration. Original full research remains available through the article/dossier links.
- Versioned local state uses ARCHITECT's `investigation-state.ts`: choices, inspected channels/lenses/evidence, note and completion; progress rendering always uses spoiler-safe session projection. No notes or answers in URLs or requests.
- Storage corruption and denied storage recover without breaking interaction; unsuccessful persistence is disclosed. Reset requires opening an explicit destructive-action disclosure.
- Unknown `?act` gets an honest status message. Locked-act UI consumes only the projector's minimal teaser and explicit consent link; the real canonical package currently has one NONE act, so a live multi-act locked journey is not claimed.

FEAR/MEMORY remain accessible through a clearly labelled compatibility handoff with explicit early-spoiler consent. Their old implementation and lack of persistent progress are disclosed. They have **not** been represented as migrated contract acts. The existing article's separate old DiveEntry modal is not removed because article-view is outside this wave's shared-file ownership; main article CTA enters the new route. Removing that duplication remains joint work with SUPER.

## Browser evidence

Runner: `scripts/investigation-audit.mjs` using existing Playwright and axe-core dependencies; no new runtime dependencies.

Executed against live Next 16.4.5 in Linux Chromium at:

- 320×568
- 390×844
- 430×932
- 768×1024
- 1280×800
- 1440×900
- 1920×1080

Each run: fresh homepage → choose published film → article CTA → SIRIUS → initial hypothesis → channel → evidence → Escape/focus return → reading → SIRIUS and restored choice → act link → personal note/revised hypothesis/completion → reload → spoiler upgrade/downgrade. No horizontal overflow or page errors observed; axe returned zero violations on the page and evidence panel for all seven viewports. Journeys ran with reduced motion enabled. This does not resolve the separate Observatory cold-load reduced-motion video-request finding.

Additional executed cases: no-JS native lens disclosure and disabled stateful inputs; keyboard Enter/open, eight Tab steps kept within modal and Escape focus restoration; corrupt JSON; localStorage getter throwing SecurityError; unknown act. All passed. A first test locator incorrectly searched English Sirius instead of the Russian accessible label; corrected test, not product. An early navigation assertion read before restoration; it now waits for the actual restored checked state. Real product defects found and fixed: unnamed FULL spoiler link; native dialog Tab boundary escaping to document in the tested Chromium.

Artifacts: `assets/previews/investigation/report.json`, `<width>-opening.png`, `<width>-evidence.png`. These are real browser captures, not mockups. Desktop/mobile opening and mobile panel visually reviewed. This is a functional integration reference, **not final cinematic art acceptance**: further SUPER review and interaction/scene composition refinement remain.

## Gates and honest limits

Node 24, pinned dependencies installed with npm ci (0 reported audit vulnerabilities). Typecheck, lint, style contract, 144 infrastructure tests, 176 domain tests and production build passed again after the final evidence-panel extraction. Final seven-viewport browser run also passed after that extraction. Media tests use external FFmpeg 7.0.2 and ffprobe on PATH, not a repository dependency change.

No native iOS Safari, macOS VoiceOver, Windows NVDA, production device performance trace, or genuine multi-act spoiler-downgrade browser acceptance executed locally. Existing native CI failures remain open; see docs/78. Linux Chromium plus axe is not AT certification. The act uses existing DOM/CSS/native disclosures without new continuous animation or GPU work; no quantified performance PASS is inferred from that.

## Next coordinated wave

1. SUPER art review of SIRIUS composition and progressive scene presentation; avoid claiming that a long accessible research surface is already the final immersive act.
2. Coordinate removal of article modal duplication, preserving one canonical route and back-to-reading context.
3. Agree architect-owned FEAR/MEMORY contracts before migrating them; do not extend the compatibility layer.
4. Fix and regression-test Observatory cold reduced-motion request race in the shared owner-approved files.
5. Native AT/Safari failures need actual platform evidence, not larger timeouts or green receipt checks.

## Wave 2 — registry integration (2026-11-28)

Supersedes the single-act limitations above. Merged PR `06c699a` and ARCHITECT `47a638b`. The existing dive route now uses the registry facade and an exhaustive projected-mechanic dispatcher: triangulation, craft factors, relationships/duels, knowledge fog/decision, battle dimensions and moral synthesis. No alternate engine or route added. Legacy FEAR and MEMORY (including evidence reordering) remain reachable; FULL is preserved on return.

State writes use an atomic current-state reference; same-tick channel/lens updates survive. Per-act reset retains other acts. Spoiler downgrade hides but does not delete deeper saved notes. Locked-act entry requires explicit consent; service settings and act navigation are native disclosures. Diagram rendering follows the projected diagram key. Relationships include before/after dimension shifts; battle cannot compare one side with itself.

Final executed gates: Node 24 typecheck, lint, 144 infrastructure tests, 180 domain tests and production build PASS. Both browser runners executed against the production build: seven sizes (320, 390, 430, 768, 1280, 1440, 1920), SIRIUS journey plus five further acts (35 act/viewport combinations), axe zero, no overflow or page errors. Explicit MAJOR consent, downgrade/restore hidden note, same-tick updates, act-only reset retaining SIRIUS, legacy MEMORY and FULL return passed. One added test initially expected an empty SIRIUS note after deliberately saving one; corrected to assert its retention, then reran both runners successfully. Audit defaults now write disposable outputs to browser-audit rather than overwrite wave-1 evidence.

Retained wave-2 evidence: `assets/previews/investigation/wave2-*` (390/1440 openings and evidence dialogs, both JSON reports). Openings inspected directly: readable responsive layout and compact disclosures; phone still delays imagery below introductory copy, desktop has substantial service-header whitespace. Functional integration is NOT cinematic/art acceptance; SUPER owns that decision. Observatory/video/emblem sources unchanged.

Kitchen remains pending ARCHITECT mapping. Read GM-02 revision 2 and GM-04 W02 updates: useful decisive gesture, defensive-barrier objection and source limits, but their separate study/session routes are not adopted. GM-02's third position is control room rather than Weir-film viewer; mapping must settle this before integration. No invented kitchen IDs or duplicate canonical source.

Existing upstream CI run 46216501707 remains distinct from these local passes: app-shell, macOS VoiceOver and native iOS failed (coordinator update); no native AT certification claimed. Reader assertions need owner review, not silent removal; local Chromium cannot replace native acceptance.

## Decision-fog follow-up

The first typed dispatcher saved a choice but did not expose the canonical `availableAtDecisionTime` distinction or option-specific supports. It also rendered fact text without its knowledge-status label, omitted duties/goods, and showed editorial judgment without its evidence/counterevidence. This follow-up renders those already-projected fields without authoring new film claims or changing the domain contract.

Selecting an option now updates a polite result region with the description, availability qualification and canonical evidence. Availability is explicitly not correctness, endorsement or proof of the hero's actual choice. A native disclosure makes every option's availability and supports readable without JavaScript. Pressure types, knowledge-state labels and duties use the existing presentation vocabulary/canonical module data.

The shared evidence callback previously returned null for support IDs outside the act's selected evidence-card list. It now retains a numbered link to that evidence's canonical dossier anchor, preserving the current spoiler query. Existing in-act cards still open the same tested dialog. No canonical registry imports added to the client and no alternative evidence database created.

Final gates on this follow-up: typecheck/lint/style contract, 144 infrastructure + 180 domain tests and production build PASS. An initial infrastructure run identified the preceding ignored `.local/reader-diagnosis.mjs` scratch file in only one lint engine's file inventory; renamed the scratch to non-executable `.txt` and reran the complete gate successfully, without changing ignore rules or assertions.

Both production browser runners reran successfully after the final numbered-link change. Seven widths: SIRIUS journey and five acts, axe0/pageerrors0/overflow0; decision choice switches available→hypothetical, survives reload, exposes actual support links; 390px support click reaches a visible canonical record with FULL and browser-back restores the selected option. Expanded decision reading also passes axe. Additional no-JS journeys at all seven widths open availability disclosure and follow an actual support link at ENDING to its visible record. Existing consent/downgrade-note/atomic-update/act-reset/MEMORY/FULL checks still pass.

Retained final screenshots: `assets/previews/investigation/decision-reading-{390,1440}.png`; report `decision-acts-report.json`. Directly inspected the preceding same-layout captures: mobile result legible, evidence links and disclosure stack naturally; desktop result readable, no added visual language or global CSS. Final change only numbers the two otherwise-identically-labelled external evidence links. These are functional screenshots, not final SUPER cinematic acceptance. Native AT and upstream reader CI remain unresolved as documented in docs/80.

Kitchen still not connected: ARCHITECT mapping remains pending. Latest GM-04 update distinguishing spatial object markers from subtitle-list evidence has been read; no prototype routes or unsynchronized markers applied.

## BATTLE: stale state recovery and source proximity

Reproduced on production before the fix: saved `comparedBattlePair = ["retired-side-one", "retired-side-two"]` survives shape parsing but matches no current projected sides. Result: **zero checked radios and zero headings inside the opened knowledge dimension**, while the private note remains present. This is a real product defect after editorial side IDs change, not a stale test expectation.

The dispatcher now validates saved pair membership against current projected sides, uses the current default pair (or first two available sides) when stale, and explains recovery without erasing notes or other act records. A comparison with fewer than two valid distinct sides remains unavailable instead of rendering empty dimensions. Valid saved pairs remain untouched. A keyboard-operable swap button changes both sides atomically and a status line identifies the compared pair. The current source IDs are also resolved beside their individual comparison cells, rather than leaving historical statements separated from their citations in the general source list. No new sources or factual claims authored; no winner/score.

Production acceptance after final changes:

- Both investigation runners PASS: SIRIUS at seven widths; five further acts × seven widths; existing consent, downgrade/restore, reset-only-act, same-tick save, legacy MEMORY and FULL return checks retained.
- BATTLE at each width: inject both-stale and one-stale pairs; default radios/content recover and private note survives; open knowledge dimension with two participant headings and Havel's two canonical source links; keyboard Space swaps; actual dimension order changes; reload retains reversed pair and note. Expanded comparison axe0 and no overflow; no page errors.
- Seven additional no-JS BATTLE cases at ENDING: default pair and historical cell sources readable via native disclosure; swap disabled before hydration. Existing seven no-JS DECISION cases also pass.
- Node24 typecheck/lint/style, 144 infrastructure + 180 domain tests and build PASS. Native AT not executed or certified.

Directly inspected final phone390/desktop1440 screenshots: status and source links readable, comparison stacks without horizontal squeeze; this preserves the existing visual system and does not claim SUPER art acceptance. Evidence: `assets/previews/investigation/battle-reading-{390,1440}.png` and `battle-acts-report.json`.

Kitchen remains blocked on the explicit ARCHITECT mapping, not on these independent robustness fixes. No new route, schema, source database, shared article edits or Observatory/emblem changes.
