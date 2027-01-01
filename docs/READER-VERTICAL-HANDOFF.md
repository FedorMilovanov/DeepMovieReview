> **Архив MOVIE.** Передача работы относится к прежнему кандидату. Его ветка, команда, приёмка и указания по выпуску не определяют текущую работу. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# Reader consolidation: engineering handoff, not release acceptance

This slice stays on `arena/b698036e-deepmoviereview`.
Inputs: ENG7fa9c6bc641447ef565c6c44d21a3f411ec181b1;
spoiler tests46ec183e029f6888b9f6303e5ceeb8249ece97a1;
session slice6380bc3c09891f4c9537d9516738751964804a18.

Includes session definitions, projection, film routes, invitation/return links,
scoped styles, browser evidence script/workflow, and negative spoiler controls.
Excludes homepage, journal-lead, header, Observatory styles, unrelated audit
rewrites and dependency updates. Native rejected-method history is preserved in
[NATIVE-39FF63C-FAILURE-RECEIPT.md](NATIVE-39FF63C-FAILURE-RECEIPT.md)
and [57-ACCESSIBILITY-CHECKS.md](57-ACCESSIBILITY-CHECKS.md).

## Independent review and repair

Requested GM-02 review in issue152 comments7292445949/7292540673.
GM-02 response7292660943 confirms the scope boundary and identifies the
same imported HashTarget bug: its delayed scroll corrections did not yield to
manual input, although its focus correction did. The existing early reader
anchor already stops on wheel/touchstart/pointerdown/keydown/hashchange/pagehide.

Real Chromium reproduction on the initially consolidated production build:
anchor scrollY3780; manual wheel ->4980; after delayed callbacks ->3780.
This is a product bug introduced by the imported helper, not a test migration.

Repair: HashTarget now transfers focus only on arrival/hashchange using
preventScroll. No timer, load/pageshow handler or scrollIntoView remains.
The existing early anchor remains the sole scripted initial-scroll owner.
Malformed percent escapes in fragments are ignored rather than throwing.
Session-experience uses the same focus-only API. Canonical session return links
remain `/films/<slug>?spoilers=<level>#<chapter>`, not the legacy `/article` URL.

## Executed validation

- Combined domain suite: **200/200 PASS** (includes six imported spoiler tests).
- Independent actual projection mutation admitted MAJOR at NONE: compile PASS,
  six imported tests yielded **3 PASS /3 FAIL**. Product source never mutated.
- Typecheck and lint PASS; preview-mode Node24 production build PASS.
- Before focus-only repair: session browser script **141 assertions PASS**.
- After repair: session script logged all141 assertions and “all checks passed”,
  but enclosing shell reached its120s tool limit; no successful process exit is
  claimed from that invocation.
- New production-browser manual-scroll regression: **7/7 widths PASS**,
  320/390/480/768/1024/1440/1920. Each performs real wheel movement and observes
  retained position through the former delayed-correction window. Added to the
  session evidence workflow; CI execution still pending.

This seven-width check is one journey, not the full reader acceptance matrix.
Full reader, axe/contrast, Firefox/WebKit and native VoiceOver/iOS must be run on
an exact integrated candidate. Earlier36/93 Chromium failure belongs to a
separate264-registry rehearsal; it is not a current-tree result or a cleared gate.
No merge/promotion or universal anchor/native stability is asserted.
