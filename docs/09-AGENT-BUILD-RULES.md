# DeepMovieReview — Agent Build Rules

> Purpose: stop future coding/design agents from simplifying away the product's core distinctions, collapsing whole-film analysis into a sin counter, or turning the project into an effect demo.

## 1. Product invariants

Any implementation agent must preserve:

- `Depiction ≠ Endorsement`;
- `Explanation ≠ Justification`;
- `Representation ≠ Prescription`;
- `Editorial ≠ Crowd`;
- `Moral Severity ≠ Film Quality`;
- `Popularity ≠ Biblical Authority`;
- the film is analyzed as story/people/relationships/ideas/craft before final normative synthesis;
- relationships, themes/messages and social models can be first-class structured data;
- scene-level evidence can support high-level verdicts;
- structured data survives presentation changes;
- accessibility and Lite mode retain all meaning.

If a schema/API/component proposal violates one of these, stop and redesign it.

## 2. Do not collapse the domain model for convenience

Forbidden shortcuts:

- one `moral_score` column for everything;
- one `worldview_score` column standing in for argued claims;
- one `relationship_score` or `family_score` replacing actual analysis;
- storing all analysis as one Markdown blob;
- storing plot, character, relationship and theme observations only as prose if the product needs to query/compare them later;
- attaching scene timestamps only to the abstract film when multiple editions can exist;
- overwriting old rubric meanings in place;
- storing community votes in the same field as editorial judgments;
- treating every morally significant event as a “sin” when virtues, omissions, pressures, consequences and repentance also exist;
- treating protagonist == role model;
- treating unpunished == endorsed;
- treating represented == prescribed.

## 3. Whole-film analysis rule

Before building a film page, identify which of these domains are materially relevant:

- STORY;
- PEOPLE / CHARACTERS;
- RELATIONSHIPS;
- FAMILY / PARENTS / YOUTH / AUTHORITY;
- THEMES / NARRATIVE QUESTIONS;
- NARRATIVE CLAIMS / WORLDVIEW;
- TEACHING SIGNALS / NARRATIVE PERMISSION;
- CRAFT / FORM;
- MORAL EVENTS / DECISIONS;
- BIBLICAL PRINCIPLES.

Not every film uses every module. But no agent may assume the moral-event branch is the entire product.

## 4. Relationship-analysis rule

Relationships are not just collections of sex/romance content warnings.

When central, model:

- trust/honesty;
- responsibility;
- commitment/fidelity where applicable;
- power/boundaries;
- sacrifice;
- conflict;
- repair/reconciliation;
- enabling/manipulation;
- relationship arc across scenes.

Keep descriptive observation separate from normative assessment.

## 5. Family / youth rule

Do not reduce parent/teen analysis to `appropriate for children`.

Potential structured concerns include:

- adult presence/responsibility;
- authority quality;
- parental modeling/hypocrisy;
- boundaries/discipline;
- peer pressure;
- rebellion vs healthy autonomy;
- maturation;
- risky behavior and consequences;
- adult role models;
- the film's picture of adulthood.

Avoid assuming youth independence is automatically rebellion or that adult authority is automatically legitimate.

## 6. Message / teaching rule

Do not infer `the film teaches X` from one line of dialogue.

Message claims can draw from:

- explicit lesson;
- recurring pattern;
- role model/cautionary model;
- reward/cost;
- normalization;
- admiration/romanticization;
- humor/ridicule;
- ending resolution;
- counterevidence.

`UNCHALLENGED ≠ ENDORSED` remains a mandatory caution.

## 7. Craft-as-evidence rule

Camera, music, editing, performance, production design, humor and genre can be evidence for sympathy/meaning/stance.

Do not separate `film craft` so completely from analysis that it cannot support interpretive claims.

At the same time:

- empathy ≠ endorsement;
- visual beauty ≠ moral approval;
- satire requires contextual reading.

## 8. Version methodology-affecting data

Version at least:

- rubrics;
- score dimensions;
- taxonomies;
- editorial reviews;
- major story/character/relationship interpretations when revised materially;
- moral events;
- narrative claims;
- teaching signals / narrative permissions where methodology changes;
- community questions/options;
- aggregation algorithms.

Historical data must remain interpretable under the rules that produced it.

## 9. Visual implementation rule

Before adding an effect, identify its semantic primitive:

- FRAME;
- LENS;
- FRACTURE;
- TRACE;
- FOG;
- CORE;
- LIGHT;
- FIELD only if the project formally adopts it across multiple semantic uses.

If no primitive applies, document why a new primitive is necessary instead of silently adding another visual language.

## 10. GPU rule

GPU is enhancement, not content ownership.

Meaningful text, navigation, ratings, evidence and conclusions stay available in semantic DOM.

Every signature GPU module needs:

- load boundary;
- dispose lifecycle;
- WebGL2 or Lite fallback;
- reduced-motion behavior;
- touch behavior;
- keyboard-accessible functional equivalent where interaction matters;
- performance measurement.

## 11. No decorative overengineering

Do not add a dependency because it is fashionable.

For every major library, state its unique responsibility.

Example allocation:

- Motion: DOM/layout/gesture animation;
- Three.js: GPU/3D;
- TSL: new shader/material systems;
- GSAP: only bounded timeline/path/Flip use cases that are genuinely better than native/Motion alternatives.

Avoid overlapping animation ownership for the same element.

## 12. Route and transition rule

The content object should usually carry the transition.

Example: selected film artwork grows/recomposes into the film hero.

Avoid unrelated transition overlays unless the transition expresses a project concept such as Film Dissection.

## 13. Performance rule

No `works on developer RTX` acceptance criterion.

Every signature feature must be tested on:

- mid/low Android;
- iOS Safari;
- desktop Safari;
- Firefox;
- forced WebGL2;
- Lite mode;
- reduced motion.

Measure frame time, input responsiveness and asset cost.

## 14. Accessibility rule

WCAG 2.2 AA is the baseline.

In particular:

- dragging must have a non-drag alternative;
- custom cursor must never remove accessible focus;
- reduced motion must disable large parallax/camera travel;
- moving content must not block reading;
- target sizes must be adequate;
- canvas-only controls require DOM equivalents;
- contrast must be tested in the actual dark palette;
- analytical distinctions cannot rely on color alone.

## 15. Editorial integrity rule

Do not automatically generate authoritative biblical verdicts from numeric rules.

AI/automation may assist:

- tagging;
- candidate plot/scene extraction;
- character/relationship candidate extraction;
- draft summaries;
- theme/question candidates;
- asset generation;
- consistency checks.

But published interpretive and normative conclusions require editorial review and explicit methodology version.

## 16. Community integrity rule

Never weight user contribution by agreement with editors.

Allowed trust signals concern behavior and contribution quality:

- verified account;
- accepted factual corrections;
- useful/well-reasoned contributions;
- anti-spam history;
- normal activity patterns.

Dissent is not abuse.

## 17. Privacy rule

Do not infer or expose sensitive personal traits from film ratings or dilemma answers.

Moral Mirror and recommendations describe observed site behavior only.

Never output `you are X% biblical` or equivalent spiritual/personality diagnosis.

## 18. Spoiler rule

Spoilers are structured data state, not only UI blur.

Any query/API/page composition must be able to filter:

- story summaries;
- plot beats;
- character arcs;
- relationship arcs;
- themes/claims;
- teaching signals;
- moral events;
- decisions;
- ending/worldview conclusions.

## 19. Evidence rule

A high-level editorial claim should eventually be traceable to structured evidence.

Depending on claim type, prefer chains such as:

```text
narrative claim → scene/ending/craft evidence
relationship claim → relationship events → scenes
teaching signal → recurring pattern / reward / framing / ending
moral claim → scene/event → evidence → principle
```

Avoid untraceable assertions embedded only in prose.

## 20. AI image rule

Generated art is a production asset, not a substitute for design.

For important images, consider:

- depth map;
- masks;
- crop-safe variants;
- dark text-safe variant;
- compression;
- metadata/provenance;
- mobile composition.

Do not animate every generated image the same way.

Do not present invented AI editorial artwork as an authentic movie still.

## 21. Homepage rule

The homepage must not open with a giant moral score or abstract Moral Core before establishing the film.

Preferred sequence starts with:

`FILM → STORY → PEOPLE → RELATIONSHIPS → IDEAS → MORAL WORLD → BIBLICAL LENS`.

The homepage must communicate that DeepMovieReview analyzes more than objectionable content.

See `11-HOMEPAGE-ARCHITECTURE.md`.

## 22. Design review checklist

Before merging a new surface:

- Is the hierarchy clear without motion?
- Is the analysis domain obvious: story, character, relationship, theme, craft, moral or biblical?
- Is red carrying meaning or merely style?
- Is the section calmer than the previous signature moment when appropriate?
- Can a user skip interaction and still understand it?
- Is typography readable at 200% zoom?
- Does touch have an intentional layout?
- Does the effect map to the visual grammar?
- Is there a measured cost budget?

## 23. Schema review checklist

Before merging a migration:

- Does it preserve editorial/community separation?
- Does it allow versions?
- Is identity stable and title-independent?
- Does it support film editions where timestamps matter?
- Can a claim point to evidence?
- Can relationship/theme/message data be queried if the feature needs it?
- Can a community suggestion exist without overwriting editorial truth?
- Does deletion/privacy behavior remain possible?
- Are aggregates separable from raw events?

## 24. Rating review checklist

Before publishing a numeric aggregate:

- Is sample size sufficient?
- Is confidence state shown?
- Is it raw or weighted?
- Can unusual voting distort it?
- Is the aggregation version recorded?
- Are editorial numbers being accidentally averaged with audience numbers?
- Is the precision justified?
- Would prose/category be more honest than a number?

## 25. Documentation rule

Large architectural decisions should update the relevant `/docs` file in the same PR.

If implementation intentionally diverges from these foundations, document:

- what changed;
- why;
- what evidence justified it;
- migration impact;
- version/date.

Do not let code become the only documentation of product philosophy.
## 26. Experience & presentation anti-simplification rule

The film analysis is experienced as a **spatial, nonlinear, cinematic investigation with a deep
content base**, not as a quiz, a flat table, or a linear document with drawers.

Forbidden as the PRIMARY experience of an analysis surface:

- flat data tables whose only interaction is sorting/filtering rows;
- "rectangle with text + choose one of N options" quiz/test cards (the analysis is not a
  multiple-choice test with a correct answer; it is inquiry with support and limitations);
- a linear scroll of "paragraph → disclosure drawer → paragraph" as the only interaction rhythm;
- two-word cards / empty visual shells with no connected deep content;
- effects before meaning (GPU/blur/animation without a semantic primitive and without content);
- six disconnected cards instead of one cinematic frame reused across lenses.

Tables, segmented controls, claim ledgers and disclosure drawers are allowed as SUPPORTING
instruments (spoiler control, evidence registry, timecode detail). They support the investigation;
they must not BE the investigation.

Positive reference: the product's own labs already prototype the target — scene-autopsy (spatial
evidence anchors with observation/supports/limitation + ACT/MOTIVE/KNOWLEDGE/PRESSURE), six-lenses
(one frame, six questions, hotspot → structured reading), living-frame (depth that earns its cost).
The target visual and the gradual playbook are illustrated in `docs/supermax/EXPERIENCE-CONTRACT.md`.

Before merging an analysis surface, confirm it is an investigation, not a quiz/table/scroll, and that
deep content is connected beneath the visual nodes. See the Definition of Done in the Experience
Contract.

## 27. Gradual migration and refactor discretion

Move toward the Experience Contract incrementally by default; do not rewrite the product in one pass.

- Promote existing labs into the canonical reading path behind quality tiers, one surface per step.
- Content before effects: connect the deep corpus and semantic DOM first, then add space/focus/GPU.
- Every step passes the correctness gates (typecheck, domain regression, lint, build, axe, CLS/INP).
- First steps: double-exposure reveal (cheapest), then the evidence map, then the verdict chamber.

Hard refactoring is permitted, at the implementer's discretion, when a surface is fundamentally a
quiz/scroll and incremental edits cannot change the interaction model, when a layer cannot be lifted
without breaking (duplicate schemas, film-registry bypass, a second state machine), or when a product
contract is structurally violated. Record such a decision and its migration impact in
`docs/119-SUPERMAX-CANONICAL-PLAN.md` §6 (see §25). Small steps are preferred; a large one is allowed
when a small one cannot cure the defect.

## 28. Promotion gate: lab to canonical reading path

A `/labs/*` prototype may enter the canonical reading path only when every condition below is met
and measured on the exact SHA being merged. The full bar with thresholds and the current measured
scoreboard lives in `docs/supermax/QUALITY-BAR.md`.

1. Real content is wired: at least 1500 words of its own reading, or every node links into a deep
   canonical block and that link is verified. Zero fixture strings (for example "Character A/B").
2. Assets are legal and real: licensed stills or commissioned art, edition LOCKED, no empty shells.
   AI artwork is never presented as a film frame.
3. Layout stability: CLS at most 0.03 at 1440 and 0.05 at 390 (top-tier target 0.01).
4. Accessibility: zero axe violations at 1440 and 390; reduced-motion preserves the semantic content
   (word-count delta at most 2 percent); full keyboard reachability; focus stays visible inside blur.
5. Performance: the quality-tier frame budget is measured and respected; INP is measured; the GPU
   layer has a working fallback.
6. Nonlinearity: at least two independent entry paths to the same content, and investigation state
   survives navigation back.
7. Meaning first: the semantic DOM carries the whole content with the canvas disabled.
8. Craft: art direction approved through a battle of two candidates from different models.
9. The promotion decision and its evidence are recorded in `docs/119-SUPERMAX-CANONICAL-PLAN.md` §6.

Until then the surface stays under `/labs` with noindex and a prototype label. Measured baseline
(2026-11-30): labs render 176-425 words with 0 images and 6 fixture strings in scene-autopsy, while
canonical pages render 5438-12378 words; axe is clean on all 15 scans; 5 of 6 labs exceed 0.025 CLS
on mobile. See `docs/supermax/AUDITS/evidence/round19-labs-audit.txt`.

## 29. A prototype is not a feature

Never report a fixture-backed demo as delivered product capability.

- A surface whose content is placeholder, whose stills are missing, or whose corpus is not wired is
  a prototype: label it, keep it noindex, and describe it as a prototype in every report.
- Depth claims are measured on rendered content, not on source-file word counts and not on mockups.
- A vision mockup proves direction, never feasibility; feasibility is proven by a running surface
  plus measurements.
- Top level is the product of canonical depth and lab spatiality. Ten demos of 200 words do not add
  up to one top-level surface, and a deep linear document alone is not top level either.

## 30. Measurement protocol for quality claims

A quality number is only admissible when the method that produced it is admissible.

- **Interaction latency.** Report INP-like latency from Event Timing entries grouped by
  `interactionId > 0`, taking the maximum duration per interaction. Never report `pointerover`,
  `pointerenter`, `pointerleave` or other hover entries as interaction latency: they are not discrete
  interactions and their presentation delay inflates the number. State the interaction count.
  Lab latency under scripted input is not field INP; say so.
- **Layout stability.** Measure CLS at 1440 and 390 and attribute every significant shift to its
  `sources` nodes with previous/current rects. A single early shift (~150 ms) with text height changes
  is a font-swap reflow, not an animation defect; name the responsible type role and CSS.
- **Keyboard.** Traverse with Tab, count unique stops, check that each stop has a visible focus ring,
  and confirm focus is not trapped. Report the tab cap and that no physical assistive tech was used.
- **GPU.** Headless browsers usually expose no GPU, so R3F/WebGPU layers do not mount and `canvas`
  count is zero. A headless run measures the semantic/DOM layer only; never claim frame-budget or
  GPU-cost results from it.
- **Repetition and scope.** One run per cell is a smoke measurement, not a distribution. Name the exact
  SHA, server, viewport, browser and script. Save the probe alongside the numbers so the run is
  reproducible.
- **Honesty.** When a method is corrected, publish both the wrong first number and the corrected one
  with the reason, rather than silently replacing it.

Reference implementation and first application: `docs/supermax/AUDITS/evidence/round20-gate.txt`.

## 31. Font loading standard

Web fonts must not move the layout after first paint.

- **Preload every font file the surface uses above the fold**, for every family that participates in
  that layout (display, body and mono), for every subset the content needs (Latin and Cyrillic).
  A partial preload leaves residual shift: measured 0.16 CLS with 2 or 4 of 6 files versus 0.0000
  with all 6.
- Prefer `next/font` (local or google) over hand-imported font CSS: it emits the preload links, owns
  the content-hashed filenames and generates a metric-matched fallback. Importing `@fontsource-*`
  CSS directly ships `font-display: swap` with no preload, which is the defect this rule prevents.
- **A metric-matched fallback is not a substitute for preload.** Overrides (`size-adjust`,
  `ascent-override`, `descent-override`, `line-gap-override`) equalise average advance width, but line
  breaking is per word: measured fallback text 0.5 percent narrower than the target still wrapped to
  six lines instead of five, leaving CLS unchanged at 390 while helping at 1440.
- **`font-display: optional` removes the shift by keeping the fallback on the first visit.** That is a
  typography decision, not a free fix; it needs explicit owner approval.
- Reserving space for one text block is not enough when several blocks re-wrap; reserve the whole
  affected region or remove the swap.
- Verify by measuring CLS at 390 and 1440 with at least three runs on the exact SHA, and isolate the
  cause by blocking fonts and images separately before naming a root cause.

Measured comparison of five remedies: `docs/supermax/AUDITS/evidence/round21-n12-experiment.txt`.

## 32. Content binding and deep-link contract

A spatial surface is only as deep as the content its nodes can actually deliver.

- **Stable ids, verified across branches.** Every visual node carries the ids it binds to (scene,
  evidence record, article block, still asset). Before promotion, check that each id resolves in the
  corpus that will ship, not only in the branch where the surface was built.
- **Same id is not same text.** Branches can carry different prose under one id (measured: 68 vs 43
  words for the same block). Reconcile and re-measure content before promotion; never assume depth
  transfers with the identifier.
- **A verified link means the reader arrives.** Existence of the target element is not enough. A deep
  link counts as verified only when, after layout settles: the target is inside the viewport, and its
  content is revealed (not inside a closed disclosure). Measured failure: 10 of 10 targets existed,
  5 landed 320 px above the viewport and one more depended on timing.
- **Anchor correction must cover every target class and every surface.** A bootstrap that re-scrolls
  only targets inside one container leaves table rows and other targets broken. Install it on every
  route that accepts deep links, and do not let smooth scrolling race late layout changes.
- **Measure reachable depth, not first paint.** Drive every state (positions, beats, tabs) and count
  unique prose. Measured: 342 words at first paint versus 970 reachable. Report both numbers.
- **Depth floor is per surface class.** A focused instrument may satisfy the depth condition through
  verified deep links into the corpus; a reading surface must carry its own corpus. State which class
  a surface is before applying the floor in `docs/supermax/QUALITY-BAR.md`.

Measured binding audit and the landing defect: `docs/supermax/AUDITS/evidence/round22-binding-audit.txt`.

## 33. Entry paths are part of the measurement

A page is not measured until every way a reader enters it is measured.

- **Measure CLS on deep-link entry, not only at the top.** A global post-hydration height change is
  invisible when the reader starts at the top and severe when it happens above their position.
  Measured on one page: 0.0192 at top entry versus 0.4766 entering at a section anchor.
- **Cover at least two deep anchors of different classes** (a prose block and a table row) at 390 and
  1440, and check where the target settles, not just the score.
- **Measure remedies in combination.** Fixing one defect can expose another: correcting the anchor
  landing moved the reader into a region where an existing shift became visible (0.0086 -> 0.4677).
  Report the matrix baseline / fix A / fix B / A+B.
- **Stabilise structure across hydration.** Server-render the final structure or reserve the space the
  hydrated apparatus will occupy, so content above a deep-link target cannot change height. A DOM
  census before and after hydration (element counts and index paths) reveals restructuring that a
  height-only diff misses.
- **Attribute honestly.** When the symptom is measured but the responsible component is not yet
  identified, publish the magnitude, timing and entry-path dependence and say the attribution is open.

Measured landing matrix and the deep-link CLS defect: `docs/supermax/AUDITS/evidence/round23-anchor-fix.txt`.

## 34. Reader-facing prose standard

Write for an adult who has seen the film. Never explain what the reader can already see.

Forbidden in reader-facing copy:

- service provenance printed under a picture ("Авторская иллюстрация · Карикатура: … Рисунок, не кадр
  из фильма."); the model caption answers the editors' question, not the reader's;
- explaining the obvious: "это означает, что", "простыми словами", "напомним, что", "как мы видим",
  "важно понимать", "стоит отметить", "читатель поймёт";
- bureaucratese: "является", "представляет собой", "осуществляется", "в рамках", "данный",
  "имеет место", "в целях", "посредством";
- empty AI-style scaffolding: "погрузимся", "давайте разберём", "в мире кино", "поистине",
  "ключевой аспект", "играет важную роль", "это не просто X, это Y" with no fact inside. Ordinary
  Russian contrast that carries a fact is allowed and must not be flagged;
- engineering vocabulary as reader headings: OBSERVATION / SUPPORTS / LIMITATION, ACT / MOTIVE /
  KNOWLEDGE / PRESSURE, FEATURED CLAIM, PASS / FAIL RULES, ACCEPTANCE CONTRACT, PHASE A GATES,
  NO DEPTH / NO GPU, INSPECT DEPTH, RUN BENCHMARK, "тир качества", "проекция знания", "семантический
  DOM". In the canonical reading path use human words ("Что видно", "Чем подтверждено", "Чего это
  не доказывает"). Inside `/labs` prototypes such labels are allowed: a lab is a bench, not an issue;
- captions that name the medium instead of the meaning ("Иллюстрация", "редакционная",
  "платформенный арт") as a visible service line.

Before publishing copy: delete the first sentence and check whether meaning survives; delete the
sentence that explains the conclusion and keep the fact; read a picture caption aloud and ask whose
question it answers. Full standard with before/after examples: `docs/supermax/EDITORIAL-STANDARD.md`.

## 35. Provenance belongs to the model, not to the visible caption

Removing a banality must never remove honesty.

- The distinction "commissioned drawing, not a film frame" stays in the model caption and in the
  accessible text (`alt` or screen-reader-only label). It must not be deleted to improve style:
  `src/lib/film-article-integrity.ts` requires the model caption to state it, and the regression suite
  asserts that a caption without it fails.
- Render the meaning, keep the provenance. If a validator requires a string in the model, change
  where it is shown, never whether it exists.
- Verification status (observation / inference / unverified) stays available, in human words, where
  it changes the reader's judgement — not as a ritual disclaimer under every image.
- Layer separation is architecture: model = provenance and support; alt = honest description;
  visible prose = meaning and argument; `/labs` = schemas and gates. Mixing the layers is a defect.

## 36. Delegation and acceptance

Work is distributed by measured strength, and accepted by measurement.

- **Keep the hard part.** Root-cause attribution, experiment design, architecture of the target
  experience and the normative form of contracts stay with the integrator. Delegate the routine:
  long gate runs, dependency batches, reformatting, verification sweeps, asset production.
- **Every assignment has an owner, a gate and an exact SHA.** A task without an acceptance gate is
  not assigned. State the gate as numbers and artefacts, not as "make it better".
- **Assign where the work lives.** Post the assignment on the pull request that carries the work, so
  the owner sees it in their own context; keep the ledger in `docs/supermax/DELEGATION-LEDGER.md`.
- **Score only what was exercised.** Use observed / claimed / untested / longitudinal, and N/E for
  untested dimensions. Branch contents are not automatically the agent's authorship; mark uncertain
  attribution as unknown. Follow the agent evaluation and role governance standard (docs/AGENT-EVALUATION-AND-ROLE-GOVERNANCE.md,
  introduced in PR #159; not present in this tree yet).
- **Accept by measurement.** A report is evidence of reporting, not of implementation. Require the
  matrix, the SHA and the artefacts; re-run the gate yourself when the claim is load-bearing.
- **Publish your own misses.** When the integrator's own gate had a hole, record it and close it in
  the same round; the ledger is dated history, not a rewritten narrative.

## 37. Entry-path stability

A page is not one product. The same URL entered from the top and entered at a fragment are
different experiences, and they must be measured separately.

- **Measure per entry path.** Top, in-page fragment, cross-page fragment; cold and warm; at least
  three runs each; at both reader widths. A gate that only opens pages from the top cannot see this
  class of defect: one page measured CLS 0.0192 from the top and 0.4766 at a fragment.
- **The first paint is the final paint.** Text must not be laid out in fallback metrics and then
  re-laid out. Ship the critical font subsets from stable same-origin URLs and preload them. A
  bundler-hashed URL cannot be preloaded, so it cannot be the delivery mechanism for text fonts.
- **Assert the served head, not the API call.** `react-dom`'s `preload()` reached only the flight
  payload on a prerendered route, where the preload scanner never looks. Verify the emitted HTML.
- **A link owes the reader its target.** Land on the fragment, then hold the landing line until the
  document stops being rebuilt. Aim only after structural mutations go quiet; a smooth scroll aimed
  at old geometry finishes hundreds of pixels away. The reader's own input ends the hold at once and
  restores the page's scroll behaviour.
- **Never buy stability from the readers who have least.** The no-script and blocked-script fallback
  is a contract, not a decoration: it stays visible without interaction. If a fallback's handover
  shifts the page, fix the order of landing — do not hide the fallback. A collapsed disclosure that
  passes a CLS gate but fails the blocked-script contract is a regression, not a fix.
- **Measure remedies in combination.** Baseline, A, B, A+B. A remedy can expose a shift that a slower
  path was hiding: instant landing made a 44px handover visible that smooth scrolling had masked.
- **Leave the gate behind.** Every stability fix ships with a runnable audit that fails on the
  measured defect, with its thresholds and its uncovered engines stated in the file.

## 38. Transient state costs no layout

A state that exists only until scripts run must not own space in the reading flow.

- **No service paragraph that hydration deletes.** A notice rendered before hydration and removed
  after it lifts everything below it. On the film index one sentence owned 53px of text plus margins
  and moved the whole list by 92px — CLS 0.0399 at 390, on a route the article-only gate never opened.
- **Put the explanation where it costs nothing.** A field's placeholder is visible in every state,
  including scripts off and scripts blocked, and occupies no flow. Longer wording belongs in
  `visuallyHidden` text bound with `aria-describedby`, so assistive technology keeps it.
- **Keep the explanation served.** Moving a notice out of the flow is not deleting it: the server
  markup must still contain it, still reference it, and still describe the disabled state. A contract
  that asked for the wording is updated to ask for the wording *and* the zero-flow placement, never
  weakened to silence.
- **Do not state the obvious in the page body.** «Доступен после загрузки скриптов» is the class of
  sentence the editorial standard bans. A disabled control already shows its state.
- **Coverage is every published route, both phases.** Measure entry and reading (scroll to the end),
  at both reader widths. Eleven of twelve routes were already clean; the twelfth was invisible to a
  gate that only opened the article. Leave the sweep behind as a runnable script.
- **Remove what the change orphans.** A class left behind by a deleted element fails the dead-style
  check; delete it in the same change.

## 39. Gates must be attributable

A gate that produces a red nobody can clear is not a gate, it is a wall.

- **Verify a claim about a gate before accepting it.** When an executor says "this red is not mine",
  reproduce the cause: read the detector, build a fixture, measure the distance. Accept or reject on
  that evidence, not on the tone of the report.
- **A detector must scan where references actually live.** The art orphan check walked only
  `src/data/*.ts`, so an asset used from a component — a `poster`, a `video.src`, a static import —
  was called an orphan. Media may not be deleted to silence a check, so a false orphan blocks a
  candidate with no way out. Scan the whole source tree and prove the fix with a fixture.
- **An acceptance artefact carries authorship.** A visual baseline is the owner's sign. Record the
  revision, the timestamp and whether the tree was dirty; refuse to record a sign that points at
  nothing. When the artefact predates the work, print the distance.
- **Attribute the red, do not erase it.** A stale baseline still fails. The report must say that the
  mismatch is not automatically the candidate's fault and that re-signing belongs to the owner.
  Never rewrite someone else's acceptance artefact to make a gate green.
- **A gate nobody runs is not a gate.** Audits outside CI produce surprises months later. Wiring them
  in is part of shipping the gate, and belongs in the assignment that owns the pipeline.

## 40. Measure the surface the reader lands on

A number in a test is a claim about the product. Before it is trusted, the surface it names must be
the surface a reader actually reaches.

- **Follow the redirect.** `/films/[slug]/article` is a legacy address that answers `308` to the film
  page. A measurement taken at the address instead of the destination measures nothing. Record the
  final URL, the exact SHA and the build mode.
- **Count what is painted, not what is served.** A string can appear 54 times in the served HTML and
  zero times in hydrated `innerText`, because it lives in the RSC payload. Count rendered elements
  and check geometry and visibility at the widths a reader uses.
- **The detector and the counter must speak the same vocabulary.** A walk that reports
  `<ClaimLedgerNote>` and a counter that filters for `*ModuleView` produce an empty set by
  construction, and `assert.ok(printed > 0)` then demands a positive number from nothing. No product
  change can clear that red. When a detector finds something the counter cannot render, fail with
  "the counter cannot render this mount" — never with a silent zero.
- **A measurement constant carries its provenance.** A hard-coded `0` with a comment is a claim that
  expires. Re-record it with the SHA, the destination URL and the method, and keep the reviewed
  inventory as the floor. Never lower a floor, delete an assert or fit the expectation to the fact.
- **Suspend the reader's snapping, not the reader's CSS.** A mandatory scroll-snap point undoes a
  partial `scrollTo`, so a reachable line is reported as a missing owner. Suspend snapping for the
  measurement, restore it after the positions are back, and prove the restore. Thresholds stay put.
- **A page-serialised probe is alone in the browser.** Playwright ships `fn.toString()`, so a
  module-scope helper is a `ReferenceError` there — invisible to `node --check` and to lint. Derive
  the probe list and the helper list from the source instead of keeping a hand-written denylist:
  a list exempts everything added after it.
- **A document may name a path because it is absent.** A gate that demands existence of every
  backticked path turns an honest statement of absence into a permanent red. Resolve globs as globs
  and require at least one match; let an absence be declared explicitly, with a reason, and make the
  declaration expire when the file appears or the citation is removed.
- **Dependency repair is surgical.** `npm update <pkg> --package-lock-only` rewrote unrelated
  entries and stripped `libc` from eight platform bindings. Splice the target block, compare the
  changed-entry set, and restore anything the tool touched without being asked.

## 41. One implementation wins on principle, not on arrival order

When two branches fix the same defect, the ledger records a decision, not a merge of both.

- **Measure both on the same surface before choosing.** Two remedies for the home reel's snap-back
  produced identical numbers: 33 → 37 ranges, 4 → 0 missing owners, 0 below threshold. Equal results
  mean the choice is about principle, and the principle must be stated.
- **Prefer the remedy that does not touch the reader's state.** Suspending `scroll-snap-type` for the
  measurement works, but it samples an offset that mandatory snapping forbids the reader to hold.
  Landing on the snap position of the aligned child measures where a reader's own swipe settles and
  never writes a style. The second is truer, so it wins even though the first was written here first.
- **Withdraw your own variant explicitly.** The loser is recorded as rejected with the reason and the
  measurement, not silently deleted. What the losing branch still owns — the missing axis, the
  ratchets, the tests — is transferred separately.
- **A fixture must reproduce the defect it guards.** A snap fixture that does not actually spring
  back proves nothing; assert the spring-back before asserting the remedy.

## 42. An indexable build must know its own origin, and noindex must not leak `follow`

- **Fail closed on the one dangerous combination.** A localhost fallback is right on a developer
  machine, where indexing is off. With `DMR_SITE_INDEXING_ENABLED=true` and no configured origin it
  publishes canonical URLs, sitemap entries and share cards pointing at a laptop. Refuse to build:
  one variable fixes that, being indexed at localhost does not.
- **`follow` is the half of robots that leaks.** Auxiliary research surfaces are `noindex` by design;
  on a closed build `follow: true` invites a crawler to walk from a preview host into the rest of the
  site. One rule for every such route: `follow` is either `false` or an expression that includes the
  site indexing flag. A new route may not invent its own policy.
- **Write the gate so it travels.** The check walks route files rather than naming them, so it passes
  on a tree that has no session routes today and fails on the tree that adds them wrongly.

## 43. A label must agree with the measurement it sits beside

A reader navigates a film by the timecode we print. In the kitchen session three labels read
`53:46` beside a frame measured at `3265.943 s`, which is `54:25`; `53:46` belongs to the
neighbouring cocoa plate at `3226.152 s`. Every one of those labels sends a reader to the wrong
shot, and none of them looks wrong on the page.

Arithmetic catches this without anyone re-watching the film, so it is a gate, not a note in a
review. Compare in seconds, take the whole timecode (`00:35:10` is not `00:35`), and judge a label
only against the measurement in its own record — a parent session's time is not a cross-reference's
verdict, and a sibling plate's measurement is not this label's alibi. Scripture (`Марк 10:43–44`)
is not a timecode.

A gate that invents defects is worse than no gate: it trains everyone to ignore red. Each
false-positive class found while building this one is now a fixture inside the test, so the
detector proves it catches the copied label and proves it leaves the cross-reference and the
verse alone. A tree without sessions still exercises the detector instead of passing because
there was nothing to look at.

## 44. One fact, one answer across surfaces

The registry and the article's closing recorded an independent re-count of the master on
2026-11-04. The canonical card's editorial note still said the file "was not re-checked here".
Both sentences were well written; together they told a reader two opposite things about whether
we had verified our own source.

Cross-surface agreement is therefore asserted, not assumed. When a measurement is updated, every
surface that speaks about it is part of the change. And when a paragraph carries two dates —
publication and a later check — it must say which event is which: a note update is not a new
edition, and a reader must not have to guess.

## 45. Method belongs in the registry, the reading belongs in the article

Reader-facing prose carried a tracker issue number, a hash algorithm, the word "залоченное", a
package schema serial in a breadcrumb, and a sentence explaining that numbers are computed rather
than typed. None of it helps a reader understand the film; all of it exposes our plumbing.

The fix is not to delete the evidence. The method stays required — in the registry, where it is
asserted record by record. When a gate demands a technical token in reader prose, the gate has
mistaken its subject: move the requirement to the surface that owns it and keep the substance
(the date, the independence, the limits of selective checking) mandatory where the reader is.
Never weaken the assertion to make the prose pass.

A gate that under-reports is the more dangerous failure. The first version of the prose gate used
a regex for quoted literals; a quotation mark inside a comment shifted every later pairing, so it
reported zero hash names in a file that contained three. Green that lies is worse than red. Scan
literals with a comment-aware pass, and keep a fixture proving a literal after a quoted comment is
still seen. When a corrected gate raises the defect count, publish the corrected number and say
which earlier number was wrong.

## 46. A claim may not exceed the evidence it cites

Film 001's record for the kitchen frame says outright that the gesture's intent cannot be
determined from stills. Two claims citing that very record asserted it anyway: a moral summary
called the tools "a threat", a character field said they "betray panic". The article's own
corrections table had already ruled the opposite.

Support is not decoration. When a record states a limit, every claim citing it inherits that
limit. The remedy is not to soften the moral reading but to ground it in what is on screen: the
restraint is filmed, the intent is not — so the argument stands on the restraint. This is checked
against the real registry, not against source text, because support is a graph and only the graph
knows which claim leans on which record.

## 47. A gate must walk every surface a reader can see

The prose gate walked string literals in data files. JSX text between tags is not a string
literal, so a homepage caption carrying internal status jargon was invisible to it. Widen the walk
to routes and components, strip comments so an explanatory note about a banned word is not itself
a defect, and prove both halves with a fixture.

Two mechanical traps found the same way. `\b` is ASCII-only: it never fires before a Cyrillic
letter, so a boundary-prefixed Russian pattern silently matches nothing. And a gate that reports
zero because it looked at the wrong shape of text is indistinguishable from a clean tree — always
ask what the gate cannot see, not only what it found.

## 48. Distinguish a hedge from a stated limit

"Возможно" and "вероятно" are noise. "По отдельным кадрам намерение не установить" is content: it
tells the reader what the evidence does not establish. Counting them together produces a
"hedging density" that punishes exactly the discipline the project exists for.

Measure them separately, publish the marker list with the numbers, and apply one instrument to
both trees before claiming one is worse. Under a declared instrument MAIN carries two hedges and
thirty-five stated limits; the candidate carries one and twenty-three. Cutting limits to improve a
ratio would trade evidence for smoothness.

## 49. Provenance is a claim, and so is an identifier

Film 002 said «по данным NHTSA» while the only declared source carrying that number was an AskMen
overview relaying it. The number was sourced; the authority was not. Naming the agency as the data
owner upgrades a secondary relay to a primary source the package never declared — the same class of
overreach as asserting an intent the evidence disclaims. State the provenance you actually hold:
name the relay, say it is a relay, keep the number.

Identifiers carry the same weight. `claim-hopper-two-days` held a text about one shooting day: the
content had been corrected and the id had not. Because stable ids own cross-entity references,
everyone writing new prose against the ledger reads the id as a fact and inherits the refuted
number. Rename atomically across every reference, or the id keeps republishing the error.

A disputed record must also keep its attributions straight: it may report that tertiary retellings
say two days, but it may not put those two days into the mouth of the person whose one-day account
the same package holds as confirmed.

## 50. Prove a new pattern on a positive example before trusting its silence

R32 recorded that `\b` is ASCII-only. R33 then used `\w`, which has the same limitation, and built
the pattern from a string, which doubled the escapes on top. The gate matched nothing and would
have passed on emptiness. Writing a rule down does not apply it.

Every new matcher ships with a positive fixture that it must catch and a negative one it must
leave alone, and it is run against the real defect before and after the fix. A green that has never
been shown to go red is not evidence.

## 51. An intermittent failure is a finding, not a flake to re-run away

The reader path produced CLS 0.021 at 390px in one 36-run pass and 0.0354 at 1440px in a later
72-run pass, while 26 isolated runs — twelve fresh contexts and fourteen sharing a warm one — stayed
at 0.0008. The shift appears under the load of the full suite, names its sources, and does not
reproduce alone.

Report it with its rate, its widths, its attributed nodes and a reproduction recipe. Do not lower
the threshold, and do not present a re-run that came back green as a pass. "Flake" is a
classification you earn by measurement, not a word that closes a ticket.
