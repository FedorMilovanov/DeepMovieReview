# SIRIUS: engineering integration wave 1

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
