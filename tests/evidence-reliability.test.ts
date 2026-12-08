import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, globSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  claimReliability,
  deriveConfidence,
  evidenceReliability,
  type EvidenceInformationLevel,
  type EvidenceSourceClass,
} from "../src/lib/evidence-reliability";
import { reviewBasis } from "../src/lib/evidence-review";
import { auditEvidenceBasis } from "../src/lib/evidence-audit";
import { tallyReviewBasis } from "../src/lib/evidence-review";
import { ClaimLedgerNote } from "../src/components/claim-ledger-note";
import { FilmEvidenceMap } from "../src/components/film-modules/evidence-map";
import {
  AutopsyModuleView,
  BiblicalSynthesisModuleView,
  CharactersModuleView,
  CraftModuleView,
  DecisionModuleView,
  FamilyYouthModuleView,
  type FilmModuleRenderContext,
  MeaningModuleView,
  MoralAnalysisModuleView,
  PermissionModuleView,
  RelationshipModuleView,
  SourcesMethodModuleView,
  StoryModuleView,
  TeachingSignalsModuleView,
} from "../src/components/film-modules/module-components";
import {
  anonymousCitingRegions,
  articleCitingRegionIds,
  articleEvidenceRows,
  articleRegionIds,
  articleReadingPressure,
  diffRegionInventory,
  closedDisclosureAround,
  mountsBehindClosedDisclosure,
  silentModuleKindsFrom,
  articleReadingPressureOf,
  articleReadingsPrinted,
  articleSurfaceReach,
  overstatementsAreHiddenFromReaders,
  statedConfidenceReach,
} from "../src/lib/stated-confidence-reach";
import { auditFilmEvidence } from "../src/lib/evidence-audit";
import { projectArticleSections } from "../src/lib/film-article";
import type { SpoilerLevel } from "../src/lib/spoilers";
import { accessibleImageAlt, evidenceBasisCaveatLabels, evidenceBasisLimitLabels, evidenceBasisMaterialLabels, evidenceBasisOutcomeLabels, generatedImageProvenance, statesNotAFrame, supportLineQualifiers } from "../src/lib/presentation-labels";
import { validateVisualAssetManifest } from "../src/lib/visual-assets";
import { articleIllustrations } from "../src/data/film-illustrations";
import { filmHomeAssets } from "../src/data/film-home-assets";
import { filmPackages, requireFilmPackageBySlug } from "../src/data/film-registry";
import type { EvidenceRecord, EvidenceReviewBasis, FilmModule } from "../src/lib/film-package";

const MATERIALS: EvidenceReviewBasis["material"][] = [
  "frames",
  "clip-frames",
  "subtitle-track",
  "interview",
  "secondary",
  "production-doc",
];
const OUTCOMES: EvidenceReviewBasis["outcome"][] = ["seen", "subtitle", "refused", "pending"];

/** A complete basis: the ledger names a material, a conclusion and nothing missing. */
/** Every module view this suite can mount, rendered with whatever context it is given. */
const renderModuleView = (item: FilmModule, ctx?: FilmModuleRenderContext): string | null => {
  switch (item.kind) {
    case "family-youth": return renderToStaticMarkup(createElement(FamilyYouthModuleView, { module: item, context: ctx }));
    case "teaching-signals": return renderToStaticMarkup(createElement(TeachingSignalsModuleView, { module: item, context: ctx }));
    case "craft": return renderToStaticMarkup(createElement(CraftModuleView, { module: item, context: ctx }));
    case "meaning": return renderToStaticMarkup(createElement(MeaningModuleView, { module: item, context: ctx }));
    case "decision": return renderToStaticMarkup(createElement(DecisionModuleView, { module: item, context: ctx }));
    case "moral-analysis": return renderToStaticMarkup(createElement(MoralAnalysisModuleView, { module: item, context: ctx }));
    case "characters": return renderToStaticMarkup(createElement(CharactersModuleView as never, { module: item, context: ctx }));
    case "relationship": return renderToStaticMarkup(createElement(RelationshipModuleView as never, { module: item, context: ctx }));
    case "story": return renderToStaticMarkup(createElement(StoryModuleView as never, { module: item, context: ctx }));
    case "permission": return renderToStaticMarkup(createElement(PermissionModuleView as never, { module: item, context: ctx }));
    case "autopsy": return renderToStaticMarkup(createElement(AutopsyModuleView as never, { module: item, context: ctx }));
    case "biblical-synthesis": return renderToStaticMarkup(createElement(BiblicalSynthesisModuleView as never, { module: item, context: ctx }));
    case "sources-method": return renderToStaticMarkup(createElement(SourcesMethodModuleView as never, { module: item, context: ctx }));
    default: return null;
  }
};

/**
 * A *complete* basis: every field the ledger records is present.
 *
 * `unrecorded: []` rather than omitting the field, and that distinction is the
 * point. The suite used to omit it, which meant these tests asserted that an
 * ABSENT field earns full confidence — the same "absence of evidence is evidence"
 * reading that `evidenceReliability` had. The tests below say "with nothing
 * unrecorded reaches the top of the scale" in their comments while passing an
 * object where nothing was recorded *about* whether anything was unrecorded.
 * Tests that want an unknown field now have to ask for `unrecorded: undefined`
 * explicitly, and there is a test for that case.
 */
const basis = (overrides: Partial<EvidenceReviewBasis> = {}): EvidenceReviewBasis => ({
  material: "frames",
  observations: 1,
  outcome: "seen",
  unrecorded: [],
  ...overrides,
});

test("a subtitle check can never read as the strongest confidence", () => {
  // The rule under guard: the text of a cue says the words exist, not that
  // anyone saw the shot. Flip `subtitle` to information 1 and this test fails.
  for (const material of MATERIALS) {
    const complete = basis({ material, outcome: "subtitle" });
    assert.equal(evidenceReliability(complete)?.information, 2, `${material}: subtitle is not a full result`);
    assert.equal(deriveConfidence(complete), "MEDIUM", `${material}: subtitle must read as MEDIUM`);
    assert.notEqual(deriveConfidence(complete), "HIGH", `${material}: subtitle must never read as HIGH`);

    // An empty `unrecorded` is an explicit «nothing missing», not a weaker case.
    const declaredComplete = basis({ material, outcome: "subtitle", unrecorded: [] });
    assert.equal(deriveConfidence(declaredComplete), "MEDIUM");
    assert.notEqual(deriveConfidence(declaredComplete), "HIGH");

    // …and no amount of observations buys the picture nobody looked at.
    assert.notEqual(deriveConfidence(basis({ material, outcome: "subtitle", observations: 40 })), "HIGH");
  }

  // Only `seen` with nothing unrecorded reaches the top of the scale.
  assert.equal(deriveConfidence(basis({ outcome: "seen" })), "HIGH");
});

test("an unrecorded reviewer or date costs exactly one step, never the floor", () => {
  // One step, not a floor: an unsigned check cannot stand at the top, but a
  // frame somebody looked at is still not a subtitle nobody read. A penalty
  // that sent everything to 3 would read all 53 Film 001 records as LOW — the
  // dead scale of 40-HIGH-out-of-44, pointing the other way.
  // `pending` is the one outcome with nothing to step down from: the ledger
  // recorded no result at that second, so an unsigned «no result» is still no
  // result rather than a weak one.
  const UNSIGNED: Record<EvidenceReviewBasis["outcome"], { information: 1 | 2 | 3 | null; confidence: string | null }> = {
    seen: { information: 2, confidence: "MEDIUM" },
    subtitle: { information: 3, confidence: "LOW" },
    refused: { information: 3, confidence: "LOW" },
    pending: { information: null, confidence: null },
  };

  for (const material of MATERIALS) {
    for (const outcome of OUTCOMES) {
      for (const unrecorded of [["reviewer"], ["date"], ["reviewer", "date"]] as EvidenceReviewBasis["unrecorded"][]) {
        const incomplete = basis({ material, outcome, unrecorded });
        const signed = evidenceReliability(basis({ material, outcome }))!;
        assert.equal(
          evidenceReliability(incomplete)?.information,
          UNSIGNED[outcome].information,
          `${material}/${outcome}/${unrecorded?.join("+")}: an unsigned check drops one step, no more`,
        );
        assert.equal(
          evidenceReliability(incomplete)!.information,
          signed.information === null ? null : Math.min(3, signed.information + 1),
          `${material}/${outcome}: the step is always exactly one`,
        );
        assert.equal(deriveConfidence(incomplete), UNSIGNED[outcome].confidence, `${material}/${outcome}: wrong confidence without a signature`);
        assert.notEqual(deriveConfidence(incomplete), "HIGH", `${material}/${outcome}: an unsigned check never reads as HIGH`);
      }

      // The completeness penalty touches the information axis only: who filled
      // the ledger in does not move the material closer to the film.
      const complete = basis({ material, outcome });
      assert.equal(
        evidenceReliability(basis({ material, outcome, unrecorded: ["reviewer"] }))?.source,
        evidenceReliability(complete)?.source,
        `${material}: the source axis is not a completeness score`,
      );
    }
  }
});

test("a seen check with no signature reads as MEDIUM — neither HIGH nor LOW", () => {
  // The case the whole penalty exists for. Film 001's ledger signs nothing, so
  // this is what every observed record will read as until it does.
  const unsignedSeen = basis({ outcome: "seen", unrecorded: ["reviewer", "date"] });
  assert.equal(deriveConfidence(unsignedSeen), "MEDIUM");
  assert.notEqual(deriveConfidence(unsignedSeen), "HIGH", "an unsigned check is not a settled one");
  assert.notEqual(deriveConfidence(unsignedSeen), "LOW", "a missing signature does not undo the observation");
  assert.equal(evidenceReliability(unsignedSeen)?.information, 2);
  assert.equal(evidenceReliability(unsignedSeen)?.source, "direct", "the material was still the film");

  // …and the step below it stays below it: an unsigned subtitle is LOW, so the
  // penalty keeps the distance between outcomes instead of flattening them.
  const unsignedSubtitle = basis({ material: "subtitle-track", outcome: "subtitle", unrecorded: ["reviewer", "date"] });
  assert.equal(deriveConfidence(unsignedSubtitle), "LOW");
  assert.equal(evidenceReliability(unsignedSubtitle)?.information, 3);
  assert.notEqual(deriveConfidence(unsignedSubtitle), deriveConfidence(unsignedSeen), "a watched frame and a read cue are not one grade");

  // A signature is the only difference between these two, and it is worth
  // exactly one grade — not none, not everything.
  assert.equal(deriveConfidence(basis({ outcome: "seen" })), "HIGH");
  assert.equal(deriveConfidence(basis({ outcome: "refused", unrecorded: ["date"] })), "LOW");

  // And a missing signature on a missing result is still a missing result.
  assert.equal(deriveConfidence(basis({ outcome: "pending", unrecorded: ["date"] })), null);
});

test("a record with no basis has no reliability and no confidence", () => {
  // Every Film 001 record carries a basis: the-truman-show-canonical.ts fills
  // it in from the ledger. The null path is the fixtures and the F&F draft —
  // and it stays missing: no exception, no invented middle of the scale.
  assert.doesNotThrow(() => evidenceReliability(undefined));
  assert.doesNotThrow(() => deriveConfidence(undefined));
  assert.equal(evidenceReliability(undefined), null);
  assert.equal(deriveConfidence(undefined), null);
  assert.equal(evidenceReliability(), null);
  assert.equal(deriveConfidence(), null);

  const record: { basis?: EvidenceReviewBasis } = {};
  assert.equal(deriveConfidence(record.basis), null);
  assert.notEqual(deriveConfidence(record.basis), "LOW");
});

test("the source axis follows the material, never the outcome", () => {
  const expected: Record<EvidenceReviewBasis["material"], EvidenceSourceClass> = {
    frames: "direct",
    "clip-frames": "direct",
    "subtitle-track": "mediated",
    interview: "mediated",
    secondary: "reported",
    "production-doc": "reported",
  };
  assert.deepEqual([...MATERIALS].sort(), Object.keys(expected).sort(), "a new material needs a declared source class");

  for (const material of MATERIALS) {
    for (const outcome of OUTCOMES) {
      assert.equal(
        evidenceReliability(basis({ material, outcome }))?.source,
        expected[material],
        `${material}/${outcome}: the material decides the source class`,
      );
    }
  }
  assert.equal(evidenceReliability(basis({ material: "secondary" }))?.source, "reported");
  assert.equal(evidenceReliability(basis({ material: "production-doc" }))?.source, "reported");
  assert.notEqual(evidenceReliability(basis({ material: "secondary", outcome: "seen" }))?.source, "direct");
});

test("every material by outcome combination resolves without an exception", () => {
  const seenSources = new Set<EvidenceSourceClass>();
  const seenLevels = new Set<EvidenceInformationLevel>();
  let combinations = 0;

  for (const material of MATERIALS) {
    for (const outcome of OUTCOMES) {
      const reliability = evidenceReliability(basis({ material, outcome }));
      assert.ok(reliability, `${material}/${outcome}: a present basis always resolves`);
      assert.ok(["direct", "mediated", "reported"].includes(reliability.source), `${material}/${outcome}: unknown source class`);
      const confidence = deriveConfidence(basis({ material, outcome }));

      // A present basis always resolves to a source — the material was always
      // something — but not always to an information level: `pending` records
      // that no check happened at that second, and the honest answer is none.
      if (outcome === "pending") {
        assert.equal(reliability.information, null, `${material}/pending: no result is not a weak result`);
        assert.equal(confidence, null, `${material}/pending: unknown must not print as LOW`);
      } else {
        assert.ok([1, 2, 3].includes(reliability.information!), `${material}/${outcome}: unknown information level`);
        assert.ok(["HIGH", "MEDIUM", "LOW"].includes(confidence ?? ""), `${material}/${outcome}: a recorded result always has a confidence`);

        // The two axes agree, in one direction only: the confidence word is the
        // information level and nothing else.
        assert.equal(confidence, { 1: "HIGH", 2: "MEDIUM", 3: "LOW" }[reliability.information!]);
        seenLevels.add(reliability.information!);
      }

      seenSources.add(reliability.source);
      combinations += 1;
    }
  }

  assert.equal(combinations, 24, "6 materials × 4 outcomes");
  assert.deepEqual([...seenSources].sort(), ["direct", "mediated", "reported"], "every source class is reachable");
  assert.deepEqual([...seenLevels].sort(), [1, 2, 3], "every information level is reachable");
});

test("the register states in the open that no check is signed", () => {
  // The grade the rule hands out is only honest if the reader can see why.
  // Every card already says «не записано: кто проверял, когда» — inside a
  // collapsed disclosure, once per record. The count says it once, in the open.
  const record = (id: string, unrecorded?: EvidenceReviewBasis["unrecorded"]): EvidenceRecord => ({
    id,
    label: `Запись ${id}`,
    observation: `Наблюдение ${id}`,
    spoilerLevel: "NONE",
    timestampSeconds: 10,
    basis: basis({ outcome: "seen", unrecorded }),
  });

  const allUnsigned = [record("a", ["reviewer", "date"]), record("b", ["reviewer", "date"])];
  assert.equal(tallyReviewBasis(allUnsigned).unsigned, 2);
  assert.equal(tallyReviewBasis([record("a"), record("b", ["date"])]).unsigned, 1);
  assert.equal(tallyReviewBasis([record("a"), record("b", [])]).unsigned, 0, "an explicit «nothing missing» is a signature, not a gap");
  assert.equal(tallyReviewBasis([{}]).unsigned, 0, "a record with no basis is unrecorded, not unsigned");

  const props = { modules: [], scenes: [], sources: [], researchDraft: false, spoilerLevel: "FULL" as const };
  const html = renderToStaticMarkup(createElement(FilmEvidenceMap, { ...props, evidence: allUnsigned }));
  assert.match(html, /Ни в одной записи журнал не указывает, кто проверял и когда/);
  assert.match(html, /не может читаться как самая надёжная/);

  const mixed = renderToStaticMarkup(
    createElement(FilmEvidenceMap, { ...props, evidence: [record("a"), record("b", ["reviewer"])] }),
  );
  assert.match(mixed, /В 1 записи журнал не указывает, кто проверял и когда/);
  assert.doesNotMatch(mixed, /Ни в одной записи/, "a partial gap must not read as a total one");

  const signed = renderToStaticMarkup(
    createElement(FilmEvidenceMap, { ...props, evidence: [record("a"), record("b")] }),
  );
  assert.doesNotMatch(signed, /журнал не указывает, кто проверял/, "the sentence disappears the day the ledger signs");
});

test("a claim is only as strong as the weakest record it cites", () => {
  // The stored confidence values are claim-level, so recomputing them is this
  // function, not deriveConfidence applied 44 times.
  const records = new Map<string, { basis?: EvidenceReviewBasis }>([
    ["seen", { basis: basis({ outcome: "seen" }) }],
    ["seen-unsigned", { basis: basis({ outcome: "seen", unrecorded: ["reviewer", "date"] }) }],
    ["subtitle", { basis: basis({ material: "subtitle-track", outcome: "subtitle" }) }],
    ["refused", { basis: basis({ outcome: "refused" }) }],
    ["pending", { basis: basis({ outcome: "pending" }) }],
    ["reported", { basis: basis({ material: "secondary", outcome: "seen" }) }],
    ["no-basis", {}],
  ]);
  const claim = (evidenceIds: string[], counterevidenceIds?: string[]) =>
    claimReliability({ evidenceIds, counterevidenceIds }, records);

  // One record: the claim reads exactly as that record does.
  assert.equal(claim(["seen"])?.confidence, "HIGH");
  assert.equal(claim(["seen"])?.confidence, deriveConfidence(records.get("seen")!.basis));
  assert.equal(claim(["seen-unsigned"])?.confidence, "MEDIUM");

  // Several: the weakest decides, in both orders — not the best, not an average.
  assert.equal(claim(["seen", "subtitle"])?.confidence, "MEDIUM");
  assert.equal(claim(["subtitle", "seen"])?.confidence, "MEDIUM");
  assert.equal(claim(["seen", "subtitle", "refused"])?.confidence, "LOW");
  assert.equal(claim(["seen", "seen"])?.confidence, "HIGH");
  assert.equal(claim(["seen", "subtitle"])?.information, 2);
  assert.equal(claim(["seen", "subtitle"])?.records, 2);

  // The source axis reports the furthest material, not the nearest one: a claim
  // that leans on somebody else's account is reported, however many frames sit
  // beside it.
  assert.equal(claim(["seen"])?.source, "direct");
  assert.equal(claim(["seen", "subtitle"])?.source, "mediated");
  assert.equal(claim(["seen", "reported"])?.source, "reported");
  assert.equal(claim(["seen", "reported"])?.confidence, "HIGH", "distance from the film is not a grade");

  // Unknown is not weak. A claim citing a record nobody examined — or an id the
  // register does not contain — has no derivable grade at all.
  assert.equal(claim(["seen", "no-basis"]), null);
  assert.equal(claim(["no-basis"]), null);
  assert.equal(claim(["seen", "truman-ev-does-not-exist"]), null);
  assert.notEqual(claim(["seen", "no-basis"]), "LOW");

  // The same for a record whose ledger holds no result at that second. This is
  // the published case: `truman-story-exit` cites six records, five of them
  // seen and `truman-ev-boat` pending, and the floor of that set is «не
  // записано» rather than «низкая» (ruling 7256944353, question 3).
  assert.equal(claim(["pending"]), null, "pending is the absence of a result, not a weak one");
  assert.equal(claim(["seen", "seen", "pending"]), null, "one unknown leg is enough");
  assert.equal(
    claim(["seen"], ["pending"])?.confidence,
    "HIGH",
    "an unknown counter-record is counted, not folded into the grade",
  );
  assert.equal(claim([]), null, "a claim that cites nothing cannot be graded");
  assert.equal(claimReliability(undefined, records), null);

  // Counterevidence is counted and handed back, never folded into the grade:
  // what a contradiction does to a claim is an editorial judgement.
  assert.equal(claim(["seen"], ["subtitle", "pending"])?.counterevidence, 2);
  assert.equal(claim(["seen"], ["subtitle", "pending"])?.confidence, "HIGH");

  // An approximate anchor is a ceiling, not a step: the claim cannot read
  // better than LOW however well the rest of the check is recorded.
  const approximate = new Map<string, { basis?: EvidenceReviewBasis }>([
    ["signed-approx", { basis: basis({ outcome: "seen", windowApproximate: true }) }],
    ["signed-exact", { basis: basis({ outcome: "seen" }) }],
  ]);
  assert.equal(claimReliability({ evidenceIds: ["signed-exact"] }, approximate)?.confidence, "HIGH");
  assert.equal(claimReliability({ evidenceIds: ["signed-approx"] }, approximate)?.confidence, "LOW");
  assert.equal(claimReliability({ evidenceIds: ["signed-approx"] }, approximate)?.approximate, true);
  assert.equal(
    claimReliability({ evidenceIds: ["signed-exact", "signed-approx"] }, approximate)?.approximate,
    true,
    "one approximate record is enough for the claim to say so",
  );
  assert.equal(claimReliability({ evidenceIds: ["signed-exact"] }, approximate)?.approximate, false);
  assert.equal(claim(["seen"])?.counterevidence, 0);
  assert.equal(claim(["seen"], ["no-basis"])?.confidence, "HIGH", "an unexamined counter-record cannot silently grade a claim");
});

test("the reader sees what the records give, beside what the claim states", () => {
  // The whole point of the ruling in 7256944353 (question 1): a gap visible
  // only in an appendix does not exist for the reader. These are the three
  // things the line may say, and the one case where it must stay silent.
  const records = new Map<string, { basis?: EvidenceReviewBasis }>([
    ["seen-unsigned", { basis: basis({ outcome: "seen", unrecorded: ["reviewer", "date"] }) }],
    ["subtitle-unsigned", { basis: basis({ material: "subtitle-track", outcome: "subtitle", unrecorded: ["date"] }) }],
    ["approx", { basis: basis({ outcome: "seen", windowApproximate: true }) }],
    ["pending", { basis: basis({ outcome: "pending" }) }],
    ["unexamined", {}],
  ]);
  const note = (stated: "HIGH" | "MEDIUM" | "LOW", evidenceIds: string[], evidenceById = records) =>
    renderToStaticMarkup(
      createElement(ClaimLedgerNote, { stated, support: { evidenceIds }, evidenceById }),
    );

  // Two surfaces describe the same reading in two vocabularies, and the merge
  // course (owner directive, 7259367777) means both will exist in one tree
  // before either is retired. This branch names the derived grade relative to
  // the stated one; `arena/e81caa50` prints how many supports were read and
  // no grade at all. What may not differ is the part the ruling fixed, so the
  // test pins that unconditionally and checks whichever vocabulary is present
  // for internal consistency.
  const reading = note("HIGH", ["seen-unsigned"]);
  assert.notEqual(reading, "", "a cited claim with a register gets a reading");
  if (/проверки дают:/.test(reading)) {
    assert.match(reading, /проверки дают: средняя/);
    assert.match(note("HIGH", ["subtitle-unsigned"]), /проверки дают: низкая/);
    assert.match(note("MEDIUM", ["seen-unsigned"]), /проверки это подтверждают/);
    assert.doesNotMatch(note("MEDIUM", ["seen-unsigned"]), /проверки дают:/, "agreement is not a correction");
  } else {
    // A surface that prints no grade must not smuggle one back through the
    // stated value: the same records read the same way whatever was claimed.
    assert.match(reading, /опоры прочитаны/);
    assert.equal(note("HIGH", ["seen-unsigned"]), note("LOW", ["seen-unsigned"]));
    for (const word of ["низкая", "средняя", "высокая"]) {
      assert.doesNotMatch(reading, new RegExp(word), `a grade word (${word}) is a grade`);
    }
  }

  // Unknown is printed as unknown. Neither «низкая» nor a silent omission:
  // the first is a lie about the check, the second hides that there is none.
  // The words are the shared ones, and the fraction is the point: a claim
  // with five examined legs and one unread leg has not gone unchecked.
  assert.match(note("HIGH", ["pending"]), /на этом таймкоде проверка не записана/);
  assert.match(note("HIGH", ["unexamined"]), /основа проверки не записана в журнале/);
  assert.match(
    note("HIGH", ["seen-unsigned", "seen-unsigned", "pending"]),
    /на этом таймкоде проверка не записана: 1 из 3 записей/,
  );
  assert.match(note("HIGH", ["seen-unsigned", "pending", "unexamined"]), /проверка не записана: 2 из 3 записей/);
  assert.doesNotMatch(note("HIGH", ["pending"]), /из 1/, "a wholly unread claim states no fraction");
  assert.doesNotMatch(note("HIGH", ["pending"]), /низкая/);

  // The approximate anchor is named at the thesis, not left in a disclosure.
  assert.match(note("HIGH", ["approx"]), /момент указан приблизительно, не отдельным кадром/);
  assert.doesNotMatch(note("HIGH", ["seen-unsigned"]), /приблизительно/);

  // Silence, not a guess: no citation, or no register to read.
  assert.equal(note("HIGH", []), "");
  assert.equal(
    renderToStaticMarkup(createElement(ClaimLedgerNote, { stated: "HIGH", support: undefined, evidenceById: records })),
    "",
  );
  assert.equal(
    renderToStaticMarkup(createElement(ClaimLedgerNote, { stated: "HIGH", support: { evidenceIds: ["seen-unsigned"] } })),
    "",
    "a renderer without the register must not invent a reading",
  );
});

/**
 * Does the reading say how *strong* the records are, or only how many?
 *
 * Ruling 7256944353 put the reading on the page so the gap between the claim
 * and the register would reach the reader. A line that counts the supports
 * («опоры прочитаны: 3 записи») is not that: three frame-by-frame checks and
 * three second-hand mentions print the same sentence, and the reader learns
 * nothing about strength from either.
 *
 * So the check is behavioural and says nothing about wording. Hold the
 * register's *shape* fixed — same ids, same number of records, every one
 * examined — and change only what the records are made of. A reading that
 * carries strength changes; a reading that carries a count cannot.
 */
test("the reading tells the reader how strong the records are, not how many", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const ids = (pkg.evidence ?? []).map((record) => record.id);
  const register = (basisFor: EvidenceReviewBasis): FilmModuleRenderContext => ({
    evidenceById: new Map(
      (pkg.evidence ?? []).map((record) => [record.id, { ...record, basis: basisFor }]),
    ),
    spoilerLevel: "FULL",
  });
  // Both registers are fully examined and identically sized; only the material
  // and the signature differ, which is exactly the axis a grade is made of.
  const strong = register(basis({ material: "frames", observations: 3, unrecorded: [] }));
  const weak = register(basis({ material: "secondary", outcome: "subtitle", unrecorded: ["reviewer", "date"] }));
  assert.ok(ids.length > 0, "sanity: the published film has a register to read");

  const render = (item: FilmModule, ctx: FilmModuleRenderContext): string | null => {
    switch (item.kind) {
      case "family-youth": return renderToStaticMarkup(createElement(FamilyYouthModuleView, { module: item, context: ctx }));
      case "teaching-signals": return renderToStaticMarkup(createElement(TeachingSignalsModuleView, { module: item, context: ctx }));
      case "craft": return renderToStaticMarkup(createElement(CraftModuleView, { module: item, context: ctx }));
      case "meaning": return renderToStaticMarkup(createElement(MeaningModuleView, { module: item, context: ctx }));
      case "decision": return renderToStaticMarkup(createElement(DecisionModuleView, { module: item, context: ctx }));
      case "moral-analysis": return renderToStaticMarkup(createElement(MoralAnalysisModuleView, { module: item, context: ctx }));
      default: return null;
    }
  };
  const readingsIn = (html: string | null): string =>
    [...(html ?? "").matchAll(/<(?:p|span)[^>]*class="claimLedger"[^>]*>([\s\S]*?)<\/(?:p|span)>/g)]
      .map((match) => visibleText(match[1]).trim())
      .join(" | ");

  let checked = 0;
  for (const moduleItem of pkg.modules ?? []) {
    const strongHtml = render(moduleItem, strong);
    const strongReadings = readingsIn(strongHtml);
    if (!strongReadings) continue; // this view prints no reading; round 17 counts that separately
    checked += 1;
    assert.notEqual(
      strongReadings,
      readingsIn(render(moduleItem, weak)),
      `${moduleItem.kind}: the reading is identical for a register of frames and a register of second-hand mentions. `
        + "It is telling the reader how many supports there are, not how strong they are — print the reading's "
        + "grade, or keep the stated grade beside it, so the gap the ruling put on the page can be seen.",
    );
  }
  assert.ok(checked > 0, "no view printed a reading, so nothing was measured");
});

test("every stated confidence on the published film carries its ledger reading", () => {
  // The wiring, measured on real data rather than asserted in prose: render
  // the real modules with the real register, and require one printed reading
  // for every claim the audit can see inside them.
  //
  // `final-synthesis` is wired the same way but cannot be rendered here — it
  // pulls in the WebGPU verdict core, which the test compiler cannot build —
  // so its single claim is verified against the production HTML instead.
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const evidenceById = new Map((pkg.evidence ?? []).map((record) => [record.id, record]));
  const context: FilmModuleRenderContext = { evidenceById, spoilerLevel: "FULL" };
  const audit = auditFilmEvidence(pkg);

  const render = (module: FilmModule, ctx?: FilmModuleRenderContext): string | null => {
    switch (module.kind) {
      case "family-youth": return renderToStaticMarkup(createElement(FamilyYouthModuleView, { module, context: ctx }));
      case "teaching-signals": return renderToStaticMarkup(createElement(TeachingSignalsModuleView, { module, context: ctx }));
      case "craft": return renderToStaticMarkup(createElement(CraftModuleView, { module, context: ctx }));
      case "meaning": return renderToStaticMarkup(createElement(MeaningModuleView, { module, context: ctx }));
      case "decision": return renderToStaticMarkup(createElement(DecisionModuleView, { module, context: ctx }));
      case "moral-analysis": return renderToStaticMarkup(createElement(MoralAnalysisModuleView, { module, context: ctx }));
      default: return null;
    }
  };

  // The population is every supported statement, graded or not, because the
  // branch this will merge with deletes the stated grades: an invariant
  // written against `audit.claims` alone would read «0 claims, 0 readings —
  // fine» on a module that prints ten readings. A reading may not outnumber
  // the statements that cite evidence, and a module holding such statements
  // may not print none of them.
  let supported = 0;
  let notes = 0;
  pkg.modules.forEach((module, index) => {
    const html = render(module, context);
    if (html === null) return;
    const here = (row: { path: string }) => row.path.startsWith(`modules[${index}]`);
    const claims = audit.claims.filter(here).length + audit.ungraded.filter(here).length;
    const printed = (html.match(/class="claimLedger"/g) ?? []).length;
    assert.ok(printed <= claims, `${module.kind}: ${printed} readings printed for ${claims} supported statements`);
    if (claims > 0) {
      assert.ok(printed > 0, `${module.kind}: ${claims} statements cite evidence and none carries a reading`);
    }
    supported += claims;
    notes += printed;
  });

  assert.ok(supported >= 36, `the wired modules hold ${supported} supported statements of the film's ${audit.claims.length} graded claims`);
  assert.ok(notes > 0 && notes <= supported, `${notes} readings printed across ${supported} supported statements`);

  // Typography is part of the ruling, not decoration. The line must not sit
  // inside the uppercase caption it follows: captions on these cards run
  // 0.62–0.68rem, and the moral ledger's topline is a four-column grid whose
  // last column is 150px wide. A sentence printed there is a sentence the
  // reader is invited to skip.
  // The requirement is a size, not a tag. Round 14 demanded `<p>` because the
  // reading was being printed inside an uppercase caption at 9.9–10.9px; the
  // other surface keeps it inline as a `<span>` and solves the same problem
  // in CSS. What must hold either way is that the class sets its own type:
  // an explicit font-size on the child beats the caption's inherited 0.62rem.
  const familyYouthHtml = render(pkg.modules.find((item) => item.kind === "family-youth")!, context)!;
  assert.match(familyYouthHtml, /class="claimLedger"/, "the reading carries the class that sets its type");
  const ledgerRule = /\.claimLedger\s*\{([^}]*)\}/.exec(readFileSync("src/styles/modules/analysis.css", "utf8"))?.[1] ?? "";
  const fontSize = Number(/font-size:\s*([\d.]+)rem/.exec(ledgerRule)?.[1] ?? 0);
  assert.ok(fontSize >= 0.8, `the reading is set at ${fontSize}rem; captions here run 0.62–0.68rem`);
  assert.match(ledgerRule, /text-transform:\s*none/, "a qualification in caption caps is a qualification to skip");
  assert.match(ledgerRule, /letter-spacing:\s*normal/, "and tracked type is caption type");

  // Giving the note its own element put it in reach of every rule that sizes
  // a `p` inside these containers — `.filmFinalVerdict > p` is display type up
  // to 6rem. So instead of trusting a list of containers I wrote down once,
  // walk the real rendered markup, collect the ancestors each note actually
  // has, and fail on any shared rule that would size it like prose.
  const containers = new Set<string>();
  const directParents = new Set<string>();
  const noteTags = new Set<string>();
  const ancestorsOfNotes = (html: string): Set<string> => {
    const stack: string[][] = [];
    const found = new Set<string>();
    const tag = /<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
    for (let m = tag.exec(html); m; m = tag.exec(html)) {
      const [, closing, name, attrs, selfClosing] = m;
      const classes = (/class="([^"]*)"/.exec(attrs)?.[1] ?? "").split(/\s+/).filter(Boolean);
      if (closing) { stack.pop(); continue; }
      if (classes.includes("claimLedger")) {
        // Which element carries the note is the other surface's call — a
        // block `<p>` below the claim here, an inline `<span>` after it on
        // `arena/e81caa50`. What matters is that the scan below looks for
        // collisions against the element that is actually used: `p` rules
        // cannot reach a span, and span rules cannot reach a paragraph.
        assert.ok(["p", "span"].includes(name), `the reading is rendered as <${name}>, which carries rules of its own`);
        noteTags.add(name);
        for (const level of stack) for (const cls of level) found.add(cls);
        for (const cls of stack[stack.length - 1] ?? []) directParents.add(cls);
        continue;
      }
      if (!selfClosing && !["br", "img", "hr", "input", "meta"].includes(name)) stack.push(classes);
    }
    return found;
  };

  for (const moduleItem of pkg.modules) {
    const html = render(moduleItem, context);
    if (html) for (const cls of ancestorsOfNotes(html)) containers.add(cls);
  }
  assert.ok(containers.has("filmObservationGrid"), "sanity: the rendered walk found a card container");

  // `final-synthesis-view` cannot be imported here (it pulls in VerdictCore),
  // and that is exactly the view whose container sizes paragraphs at 6rem.
  // So read the call sites too: same walk, over the JSX source.
  for (const file of globSync("src/components/**/*.tsx")) {
    const source = readFileSync(file, "utf8");
    if (!source.includes("<ClaimLedgerNote")) continue;
    const stack: string[][] = [];
    const tag = /<(\/?)([A-Za-z][\w.-]*)((?:[^>"'{}]|"[^"]*"|'[^']*'|\{[^{}]*\})*?)(\/?)>/g;
    for (let m = tag.exec(source); m; m = tag.exec(source)) {
      const [, closing, name, attrs, selfClosing] = m;
      if (closing) { stack.pop(); continue; }
      if (name === "ClaimLedgerNote") {
        for (const level of stack) for (const cls of level) containers.add(cls);
        for (const cls of stack[stack.length - 1] ?? []) directParents.add(cls);
        continue;
      }
      if (!selfClosing) stack.push((/className="([^"]*)"/.exec(attrs)?.[1] ?? "").split(/\s+/).filter(Boolean));
    }
  }
  assert.ok(containers.has("filmFinalVerdict"), "sanity: the source walk found the verdict container");

  const sheets = globSync("src/styles/**/*.css").map((file) => [file, readFileSync(file, "utf8")] as const);
  const sized = /font-size|font-family|line-height|text-transform|letter-spacing/;
  for (const [file, css] of sheets) {
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!sized.test(match[2])) continue;
      for (const selector of match[1].split(",").map((part) => part.trim())) {
        const tails = [...noteTags].map((tag) => new RegExp(`\\b${tag}\\b\\s*(:not\\([^)]*\\))?\\s*$`));
        if (!tails.some((tail) => tail.test(selector))) continue;
        if (selector.includes("claimLedger")) continue;
        // `.filmMoralLedger` must not match `.filmMoralLedgerMeta`, and a rule
        // written with `>` only reaches the note if it names its real parent.
        const reaches = [...noteTags].some((tag) => selector.trim().endsWith(tag) && new RegExp(`> \\s*${tag}$`).test(selector.trim().replace(/\s+/g, " ")))
          ? directParents
          : containers;
        const target = [...reaches].find((cls) => new RegExp(`\\.${cls}(?![\\w-])`).test(selector));
        assert.ok(
          !target,
          `${file}: \`${selector}\` sizes paragraphs inside .${target}, which is where the ledger's `
            + `reading prints. Exclude it with :not(.claimLedger) or the note renders as display type.`,
        );
      }
    }
  }

  // And the stylesheet must keep giving it its own size, instead of letting
  // it inherit the caption it follows.
  const css = readFileSync("src/styles/modules/analysis.css", "utf8");
  const rule = css.slice(css.indexOf(".claimLedger {"), css.indexOf("}", css.indexOf(".claimLedger {")));
  const size = /font-size:\s*([\d.]+)rem/.exec(rule);
  assert.ok(size, ".claimLedger must declare its own font-size");
  assert.ok(Number(size![1]) >= 0.8, `the reading is set at ${size![1]}rem; captions are 0.62–0.68rem`);

  // The words the reader actually gets, on the real register. Asserting a
  // particular sentence here would only assert this branch's vocabulary, so
  // assert the property the sentence exists for: the printed reading has to
  // track the records. Strip every basis out of the register and the same
  // claim must print something different — otherwise the note is decoration
  // that happens to sit next to the evidence.
  const familyYouth = pkg.modules.find((module) => module.kind === "family-youth")!;
  const textOfReading = (html: string): string =>
    [...html.matchAll(/<(?:p|span)[^>]*class="claimLedger"[^>]*>([\s\S]*?)<\/(?:p|span)>/g)]
      .map((match) => visibleText(match[1]).trim())
      .join(" | ");

  const read = textOfReading(render(familyYouth, context)!);
  assert.match(read, /[а-яё]{4}/i, "the reading prints a sentence, not an empty element");

  const unexamined: FilmModuleRenderContext = {
    ...context,
    evidenceById: new Map(
      [...(context.evidenceById ?? new Map())].map(([id, record]) => [id, { ...record, basis: undefined }]),
    ),
  };
  const unread = textOfReading(render(familyYouth, unexamined)!);
  assert.match(unread, /[а-яё]{4}/i, "an unexamined register still gets a sentence");
  assert.notEqual(read, unread, "the printed reading does not change when the records do");

  // Without the register at all the page degrades to what it said before
  // this commit, instead of rendering an empty or invented reading.
  const bare = render(familyYouth, {})!;
  assert.ok(bare.length > 0, "the module still renders without the register");
  assert.doesNotMatch(bare, /claimLedger/);
});

/**
 * Per-view source, extracted by function body: every module view but four lives
 * in one file, so a file-level grep cannot answer «does *this* view print a
 * grade». Module scope because two tests need the same answer, and the second
 * one must consume the derivation the first one proved rather than restate it.
 */
const viewSourcesByKind = (kinds: ReadonlySet<string>): Map<string, string> => {
  const files = [
    "src/components/film-modules/module-components.tsx",
    ...globSync("src/components/film-modules/*-view.tsx"),
  ];
  const bodies = new Map<string, string>();
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const starts = [...text.matchAll(/export function (\w+ModuleView)\b/g)];
    starts.forEach((match, index) => {
      const from = match.index!;
      const to = index + 1 < starts.length ? starts[index + 1].index! : text.length;
      bodies.set(match[1], text.slice(from, to));
    });
  }
  const named = (kind: string) =>
    `${kind.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join("")}ModuleView`;
  const sources = new Map<string, string>();
  for (const kind of kinds) {
    const body = bodies.get(named(kind));
    assert.ok(body, `no view source found for ${kind} (expected ${named(kind)})`);
    sources.set(kind, body!);
  }
  return sources;
};

/**
 * Every module kind the registry actually uses, read from the packages rather
 * than typed here: the mechanical `XModuleView` name does not hold for all of
 * them (`moral-analysis`, `sources-method`), and a hand-written list would go
 * stale the first time a film adds a kind.
 */
const ALL_MODULE_KINDS: ReadonlySet<string> = new Set(
  filmPackages.flatMap((pkg) => (pkg.modules ?? []).map((module) => module.kind)),
);

test("the list of views that never print a stated grade is proven by rendering, not by reading", () => {
  // Review has now twice counted grades the reader cannot see: a claim is
  // reachable only if its view prints it. Rather than trust a list, render
  // every module twice with every stated confidence set first to HIGH and
  // then to LOW, strip the ledger's own notes, and diff. A view that prints
  // the grade cannot render identically for both.
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const context: FilmModuleRenderContext = {
    evidenceById: new Map((pkg.evidence ?? []).map((record) => [record.id, record])),
    spoilerLevel: "FULL",
  };

  const measuredSilent = new Set<string>();


  const renderAnyKind = (module: FilmModule): string | null => {
    const props = { module: module as never, context };
    switch (module.kind) {
      case "story": return renderToStaticMarkup(createElement(StoryModuleView, props));
      case "characters": return renderToStaticMarkup(createElement(CharactersModuleView, props));
      case "relationship": return renderToStaticMarkup(createElement(RelationshipModuleView, props));
      case "family-youth": return renderToStaticMarkup(createElement(FamilyYouthModuleView, props));
      case "meaning": return renderToStaticMarkup(createElement(MeaningModuleView, props));
      case "teaching-signals": return renderToStaticMarkup(createElement(TeachingSignalsModuleView, props));
      case "permission": return renderToStaticMarkup(createElement(PermissionModuleView, props));
      case "craft": return renderToStaticMarkup(createElement(CraftModuleView, props));
      case "autopsy": return renderToStaticMarkup(createElement(AutopsyModuleView, props));
      case "decision": return renderToStaticMarkup(createElement(DecisionModuleView, props));
      case "moral-analysis": return renderToStaticMarkup(createElement(MoralAnalysisModuleView, props));
      case "biblical-synthesis": return renderToStaticMarkup(createElement(BiblicalSynthesisModuleView, props));
      case "sources-method": return renderToStaticMarkup(createElement(SourcesMethodModuleView, props));
      // `final-synthesis` pulls in VerdictCore and cannot be imported here.
      default: return null;
    }
  };

  // A module that states no confidence anywhere renders identically for both
  // values for a trivial reason, and counting it as "silent" would be a free
  // pass. Report how many grades were actually set.
  const graded = (module: FilmModule, value: string): { module: FilmModule; set: number } => {
    const clone = structuredClone(module);
    let set = 0;
    const walk = (node: unknown): void => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) { node.forEach(walk); return; }
      const record = node as Record<string, unknown>;
      if (typeof record.confidence === "string") { record.confidence = value; set += 1; }
      Object.values(record).forEach(walk);
    };
    walk(clone);
    return { module: clone, set };
  };

  const withoutNotes = (html: string) => html.replace(/<p class="claimLedger"[\s\S]*?<\/p>/g, "");
  const checked = new Set<string>();

  for (const moduleItem of pkg.modules ?? []) {
    const strong = graded(moduleItem, "HIGH");
    if (strong.set === 0) continue;
    const high = renderAnyKind(strong.module);
    const low = renderAnyKind(graded(moduleItem, "LOW").module);
    if (high === null || low === null) continue;
    checked.add(moduleItem.kind);
    if (withoutNotes(high) === withoutNotes(low)) measuredSilent.add(moduleItem.kind);
  }

  // Source against render. `silentModuleKindsFrom` reads each view's body and
  // calls a view silent when it never mentions `confidenceLabels`; the loop
  // above asked the markup. They must agree — and because the answer is
  // derived rather than declared, a branch that deletes every printed grade
  // produces «all kinds are silent» on its own instead of leaving a list that
  // lies. That is the shape this has to have before the merge the owner
  // called for (7259367777), where both designs live in one tree.
  const fromSource = silentModuleKindsFrom(viewSourcesByKind(checked));
  assert.deepEqual(
    [...measuredSilent].sort(),
    [...fromSource].filter((kind) => checked.has(kind)).sort(),
    "a view that prints no stated grade is exactly a view that never reads confidenceLabels",
  );

  // Every kind the derived set calls silent has to have been rendered here,
  // or its silence was assumed rather than observed.
  for (const kind of fromSource) {
    if (!checked.has(kind)) continue;
    assert.ok(measuredSilent.has(kind), `${kind} was called silent by its source but printed a difference`);
  }
  assert.ok(checked.size >= 8, `only ${checked.size} module kinds that state a grade were rendered`);
});

test("what a reader reaches is counted from the page, not from the package", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  // The silent kinds are derived from the views, never assumed. The render
  // comparison above is what makes the derivation trustworthy, so this test
  // consumes its answer rather than restating a list.
  const silentKinds = silentModuleKindsFrom(viewSourcesByKind(ALL_MODULE_KINDS));
  const opening = statedConfidenceReach(pkg, "NONE", silentKinds);
  const whole = statedConfidenceReach(pkg, "FULL", silentKinds);

  assert.equal(whole.claims, auditFilmEvidence(pkg).claims.length, "the last stop reveals every claim");
  assert.equal(
    whole.printed + 7,
    whole.claims,
    "seven claims state a grade no view prints: permission 6, autopsy 1",
  );
  assert.ok(opening.printed <= 2, `the opening page prints ${opening.printed} stated grades`);
  assert.equal(whole.contradicted + whole.agreeing, whole.printed, "every printed grade is read, one way or the other");
  // The run is the part of this a reader feels: the page asserting the same
  // grade over and over while its own ledger disagrees underneath.
  assert.ok(
    (whole.longestRun?.length ?? 0) >= 10,
    `the longest stretch of identical stated grades is ${whole.longestRun?.length}`,
  );
});

test("when the page stops printing grades, the gap becomes a defect instead of a disclosure", () => {
  // The report refuses to fail on 43 overstatements because the ruling calls
  // them published. Remove the last printed grade and that sentence stops
  // being true, so the gate has to notice. This is the hinge between the two
  // readings of the ruling that are live on two branches at once.
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const silentKinds = silentModuleKindsFrom(viewSourcesByKind(ALL_MODULE_KINDS));
  assert.equal(
    overstatementsAreHiddenFromReaders(pkg, silentKinds),
    false,
    "today every stated grade is printed beside its claim",
  );

  // A package whose only graded module is one no view prints: the same rows,
  // no reader.
  const silent = { ...pkg, modules: (pkg.modules ?? []).filter((item) => item.kind === "permission") };
  assert.ok(statedConfidenceReach(silent, "FULL", silentKinds).claims > 0, "the fixture still states grades");
  assert.equal(statedConfidenceReach(silent, "FULL", silentKinds).printed, 0);
  assert.equal(
    overstatementsAreHiddenFromReaders(silent, silentKinds),
    true,
    "nothing reaches the reader, so nothing is published",
  );
});

test("the ledger's reading is not filed in a closed appendix", () => {
  // What the ruling forbids is an *asymmetry*: a claim the reader can see
  // whose qualification they cannot. Round 26 wrote this as «the dossier may
  // not sit in a closed <details>», which is the same thing only while the
  // dossier is the visible surface.
  //
  // The catalogue branch changed that. On PR #157 the film route shows a
  // 15 780-word article and files the whole dossier in one closed appendix.
  // Measured on the assembled tree: 0 readings and 0 stated confidences
  // before the appendix, 46 readings and 47 grades inside it. Both halves of
  // the pair moved together, so no reader meets a claim whose reading is
  // missing — and a blanket rule would have failed a tree that does not have
  // the defect. Whether the register should reach the reader without a click
  // is a product question for the owner, and a product question is not a
  // test's to settle.
  //
  // So the mount of a whole dossier is allowed behind a disclosure, and what
  // stays forbidden is the asymmetry itself: a note mounted by a route beside
  // a claim that route renders, or a dossier hidden while a note is left out
  // in the open.
  for (const file of [...globSync("src/components/**/*.tsx"), ...globSync("src/app/**/*.tsx")]) {
    const source = readFileSync(file, "utf8");
    assert.equal(
      closedDisclosureAround(source, "<ClaimLedgerNote"),
      null,
      `${file}: <ClaimLedgerNote is rendered inside a closed <details> while the claim it qualifies is not. `
        + `Ruling 7256944353: a gap visible only in an appendix does not exist for the reader.`,
    );
    const dossierHidden = source.includes("<FilmModuleList") && closedDisclosureAround(source, "<FilmModuleList");
    assert.ok(
      !(dossierHidden && source.includes("<ClaimLedgerNote")),
      `${file}: the dossier is filed in a closed <details> while a reading is mounted outside it — `
        + `the reader meets a qualification whose claim is hidden, or a claim whose qualification is.`,
    );
  }

  // The two shapes the defect takes, so the walk is not trusted on faith.
  const direct = `export function Page() { return (<details className="x"><FilmModuleList modules={m} /></details>); }`;
  assert.ok(closedDisclosureAround(direct, "<FilmModuleList"), "direct nesting must be caught");
  const viaConst = `const dossier = (<><FilmModuleList modules={m} /></>);
export function Page() { return (<details className="filmReadingAppendix"><summary>Приложение</summary>{dossier}</details>); }`;
  assert.ok(closedDisclosureAround(viaConst, "<FilmModuleList"), "indirection through a const must be caught");
  const opened = `const dossier = (<><FilmModuleList modules={m} /></>);
export function Page() { return (<details open><summary>Приложение</summary>{dossier}</details>); }`;
  assert.equal(closedDisclosureAround(opened, "<FilmModuleList"), null, "an open disclosure is not an appendix");

  // The report asks the same question of whole routes, and its answer is what
  // decides whether the reach figures are printed with a correction. Prove the
  // wrapper on both shapes: a hidden mount is named with its file, a reachable
  // one is not named at all. (On the head of PR #153 this returns the unified
  // film route, which is why the figure now carries its caveat.)
  assert.deepEqual(
    mountsBehindClosedDisclosure(new Map([["app/page.tsx", viaConst], ["app/open.tsx", opened]]), ["<FilmModuleList"]),
    ["app/page.tsx: <FilmModuleList"],
  );
  assert.deepEqual(mountsBehindClosedDisclosure(new Map([["app/open.tsx", opened]]), ["<FilmModuleList"]), []);

  // The source walk answers for the mounts it can see. What the reader meets
  // is the rendered tree, where a note can end up inside a disclosure that
  // another component opened — the craft module prints its note and *then* a
  // `<details>`, and one reordering would swap that without touching a route.
  // So ask the same question of the markup, with a stack rather than a count:
  // sibling disclosures balance out, nested ones do not.
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const context: FilmModuleRenderContext = {
    evidenceById: new Map((pkg.evidence ?? []).map((record) => [record.id, record])),
    spoilerLevel: "FULL",
  };
  const readingsBehindAClosedDisclosure = (html: string): number => {
    const stack: boolean[] = [];
    let hidden = 0;
    for (const match of html.matchAll(/<details\b([^>]*)>|<\/details>|class="claimLedger"/g)) {
      const token = match[0];
      if (token.startsWith("</details")) stack.pop();
      else if (token.startsWith("<details")) stack.push(/\bopen\b/.test(match[1] ?? ""));
      else if (stack.length > 0 && !stack.every(Boolean)) hidden += 1;
    }
    return hidden;
  };
  let rendered = 0;
  for (const moduleItem of pkg.modules ?? []) {
    const html = renderModuleView(moduleItem, context);
    if (!html?.includes("claimLedger")) continue;
    rendered += 1;
    assert.equal(
      readingsBehindAClosedDisclosure(html),
      0,
      `${moduleItem.kind}: a reading is rendered inside a closed <details>, so the reader meets it only after a click`,
    );
  }
  assert.ok(rendered > 0, "sanity: no module rendered a reading, so nothing was walked");

  // And the walk must be able to fail: the same markup with the note moved
  // one level in.
  assert.equal(readingsBehindAClosedDisclosure('<details><summary>s</summary><p class="claimLedger">x</p></details>'), 1);
  assert.equal(readingsBehindAClosedDisclosure('<details open><p class="claimLedger">x</p></details>'), 0);
  assert.equal(readingsBehindAClosedDisclosure('<details><summary>s</summary></details><p class="claimLedger">x</p>'), 0);
});

/**
 * A stored identifier must not carry the publication's name.
 *
 * The method module prints four stored strings verbatim —
 * `methodologyVersion`, `editorialRevision`, `analyzedEdition`,
 * `lastReviewedAt` — so an identifier written years ago is reader-facing text
 * today. Three film packages carried `deepwaters-method-v1`, and the rendered
 * page said «Методология: deepwaters-method-v1» at every spoiler level long
 * after the edition stopped being called that.
 *
 * MAX2's rebrand guard (`9a652a0`) was written for exactly this failure and
 * still missed it: it looks for the name as prose — /\bDeep Waters\b/ —
 * while the leak was a slug, lowercase and unspaced. So the rule here is not
 * "ban the retired spelling" but the one that survives the next rename: a
 * stored id may not contain the publication's name at all, whatever the name
 * currently is. `SITE_NAME` is read from the identity module when a merge
 * brings one in, so after the merge `caustics-method-v1` is a failure too.
 *
 * Scope is `filmPackages`, which is the served registry, and that boundary is
 * deliberate: the frozen research draft (`films/the-truman-show.ts`, kept
 * unimported by its own guard) still says `deepwaters-method-v1` because that
 * is what it said when it was frozen. A rebrand renames what is published, not
 * what is archived — the first mutant for this test rewrote the archive and
 * survived, which is the correct answer, not a gap.
 */
const namesTheEditionHasUsed = (identitySource: string | null): string[] => {
  const retired = ["Deep Waters", "Глубокие воды"];
  const current = identitySource?.match(/SITE_NAME\s*=\s*["'`]([^"'`]+)["'`]/)?.[1];
  return current ? [...retired, current] : retired;
};

const publicationNameIn = (value: string, names: readonly string[]): string | null => {
  for (const name of names) {
    const spellings = name
      .trim()
      .split(/\s+/)
      .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\s_-]*");
    if (new RegExp(spellings, "iu").test(value)) return name;
  }
  return null;
};

test("a stored identifier the page prints does not carry the publication's name", () => {
  const identity = globSync("src/data/site-identity.ts")[0] ?? null;
  const names = namesTheEditionHasUsed(identity ? readFileSync(identity, "utf8") : null);

  for (const [index, pkg] of filmPackages.entries()) {
    for (const moduleItem of pkg.modules) {
      if (moduleItem.kind !== "sources-method") continue;
      const printed = {
        methodologyVersion: moduleItem.methodologyVersion,
        editorialRevision: moduleItem.editorialRevision,
        analyzedEdition: moduleItem.analyzedEdition,
        lastReviewedAt: moduleItem.lastReviewedAt ?? "",
      };
      for (const [field, value] of Object.entries(printed)) {
        assert.equal(
          publicationNameIn(value, names),
          null,
          `package ${index} / ${moduleItem.id}: ${field} = "${value}" prints the edition's own name to the reader. A stored id must outlive a rebrand.`,
        );
      }
    }
  }

  // The helper is the whole test, so it is checked against the shapes the name
  // actually took rather than trusted.
  assert.equal(publicationNameIn("deepwaters-method-v1", names), "Deep Waters", "the slug form is the one that survived");
  assert.equal(publicationNameIn("Deep Waters", names), "Deep Waters");
  assert.equal(publicationNameIn("глубокие_воды-v2", names), "Глубокие воды", "Cyrillic, folded and separated");
  assert.equal(publicationNameIn("editorial-method-v1", names), null, "a brand-free id is allowed");
  assert.equal(publicationNameIn("deeply watered scenes", names), null, "adjacent words are not the mark");

  const withIdentity = namesTheEditionHasUsed('export const SITE_NAME = "CAUSTICS";');
  assert.ok(withIdentity.includes("CAUSTICS"), "a merged identity module extends the ban to the current name");
  assert.equal(publicationNameIn("caustics-method-v2", withIdentity), "CAUSTICS", "the next rename is covered in advance");
});

/**
 * The surface that publishes a claim is the surface that owes it a reading.
 *
 * Round 17 spared the 43 overstatements because the ruling calls them
 * published; round 18 asked whether a grade is reachable at all. Both asked
 * the question of *the package*. ENG's reply (7258619791) splits it: the
 * article is the reader's surface by design, the dossier is an appendix, and
 * a claim can therefore be published on one surface while its reading is
 * printed on another.
 *
 * Rendered on this branch, the article prints 0 readings and 0 grades at every
 * spoiler level while the dossier page prints 37. So the exemption round 17
 * granted is held up by a surface the reader of the article never sees. This
 * test refuses to let that stay unnamed, and refuses to let it grow.
 *
 * It is a ratchet, not a failure: whether the article should carry neutral
 * notes is the contract ENG asked MAX1/SUPER for, and `--strict` must not
 * decide an open editorial question. What a test can do is hold the number.
 */
const stripComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/**
 * The words left in rendered markup once the tags are gone.
 *
 * Written as a scan rather than `html.replace(/<[^>]*>/g, "")` on purpose.
 * CodeQL reads a single-pass removal of `<…>` as an attempt to sanitise
 * untrusted HTML and reports it (`js/incomplete-multi-character-sanitization`),
 * because one pass over `<scr<x>ipt>` hands back `<script>`. The repository
 * fails closed on any finding, and arguing «but these strings are our own
 * markup, and the result is asserted on, never mounted» in a comment does not
 * make the scanner wrong about the shape. A scanner that counts depth cannot
 * re-form a tag it has already passed, and it says what this does: read the
 * text, not clean it.
 */
const visibleText = (html: string): string => {
  let text = "";
  let depth = 0;
  for (const character of html) {
    if (character === "<") depth += 1;
    else if (character === ">") depth = Math.max(0, depth - 1);
    else if (depth === 0) text += character;
  }
  return text;
};

/**
 * Mounts on the article surface that are wired to print a reading.
 *
 * The first version of this walk globbed `src/components/film-article/**` and
 * missed the case that matters, which the merge with `arena/e81caa50` then
 * demonstrated: the article mounts `DecisionModuleView`, and that component
 * lives in `src/components/film-modules/module-components.tsx`. A
 * directory-scoped walk never sees it.
 *
 * Presence is still not printing. `ClaimLedgerNote` returns null without an
 * evidence register, so the same mount prints a reading or nothing depending
 * on one prop — `<DecisionModuleView module={module} />` here against
 * `<DecisionModuleView module={module} context={{ evidenceById }} />` on
 * `9a652a0`, which is the whole difference between 0 readings in this article
 * and 1. So what is counted is the wiring: a mount of a reading-capable
 * component that is handed the register.
 */
const articleReadingCapableMounts = (): string[] => {
  const entry = [
    ...globSync("src/app/films/[slug]/article/**/*.tsx"),
    ...globSync("src/components/film-article/**/*.tsx"),
  ];
  const sources = new Map(entry.map((file) => [file, stripComments(readFileSync(file, "utf8"))]));

  // One hop out of the article's own directory is enough to reach the module
  // views it composes; anything deeper is not mounted by this surface.
  const printsReading = new Set<string>();
  for (const [, source] of sources) {
    for (const match of source.matchAll(/import \{([^}]*)\} from "@\/(components\/[^"]+)"/g)) {
      const file = `src/${match[2]}.tsx`;
      if (!globSync(file).length) continue;
      if (!/<ClaimLedgerNote\b/.test(stripComments(readFileSync(file, "utf8")))) continue;
      for (const name of match[1].split(",")) printsReading.add(name.trim());
    }
    if (/<ClaimLedgerNote\b/.test(source)) printsReading.add("ClaimLedgerNote");
  }

  const wired: string[] = [];
  for (const [file, source] of sources) {
    for (const name of printsReading) {
      for (const mount of source.matchAll(new RegExp(`<${name}\\b([^>]*)>`, "g"))) {
        if (/\b(context|evidenceById)=/.test(mount[1]) || name === "ClaimLedgerNote") {
          wired.push(`${file}: <${name}>`);
        }
      }
    }
  }
  return wired;
};

test("a claim published in the article is counted against the reading the article prints", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  // Counted where the notes are printed, not assumed. `next start` on this
  // candidate returns 7 / 26 / 54 / 106 / 113 elements with class `claimLedger`
  // across NONE…FULL, measured on the rendered page; `articleReadingsPrinted`
  // answers the article surface alone, 3 / 8 / 26 / 48 / 57, and the walk below
  // re-renders every paragraph to confirm that number rather than restate it.
  // The rest of the 113 is module surface — story and relationship summaries,
  // beats, the autopsy — which this test does not enter. The `0` this replaced
  // was a stale measurement of a page that no longer exists.
  const evidenceById = new Map((pkg.evidence ?? []).map((record) => [record.id, record]));
  const printedAt = (level: SpoilerLevel) =>
    projectArticleSections(pkg.article!, level, { stills: false }).visibleSections
      .flatMap((section) => section.blocks)
      .filter((block) => block.kind === "paragraph")
      // Every paragraph and its support, not only the ones that already cite
      // something: the count under test is a statement about the note's gate,
      // so the walk must not assume the answer the gate gives.
      .map((block) => (renderToStaticMarkup(createElement(ClaimLedgerNote, { support: block.support, evidenceById })).match(/class="claimLedger"/g) ?? []).length)
      .reduce((total, count) => total + count, 0);
  // Two implementations of one question is how the report and this test came to
  // disagree: the script passed a literal 0 and reported 119 unaccompanied
  // regions while the note had been printing beside them for weeks. The library
  // now answers, this render confirms it, and neither can move alone.
  for (const level of ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"] as const) {
    assert.equal(
      articleReadingsPrinted(pkg, level),
      printedAt(level),
      `the library count and the rendered article disagree at ${level}`,
    );
  }
  const byLevel = (["NONE", "MINOR", "MAJOR", "ENDING", "FULL"] as const).map((level) =>
    articleSurfaceReach(pkg, level, articleReadingsPrinted(pkg, level)),
  );

  // This used to be five absolute ceilings — 4 / 18 / 49 / 103 / 115, measured
  // on 2026-11-29. They fired twice, both times on a trial merge where another
  // branch had legitimately added evidence-citing paragraphs (115 → 119, 4 → 6),
  // and never once on a defect. A gate whose every firing so far has been a
  // false positive teaches people to raise the number, which is how a ratchet
  // becomes a formality. What follows keeps the signal and drops the count.

  // 1. The split is exhaustive: every supported region is either accompanied
  //    by a reading or not, and no third state hides a claim from both totals.
  for (const reach of byLevel) {
    assert.equal(
      reach.withReading + reach.unaccompanied,
      reach.supported,
      `${reach.level}: ${reach.supported} supported regions do not add up`,
    );
  }

  // 2. Coverage may improve and may not regress — and the floor comes from a
  //    reviewed file, not from this tree. The first version of this read
  //    `const coverageFloor = 0` with a comment promising that the day a
  //    reading appeared, deleting it would go red by itself. ENG checked the
  //    promise against the real function and it is false (7262900844): 1 → 0
  //    satisfies both the split and `>= 0`, because a floor derived from the
  //    same data it guards falls whenever the data does. So the number lives
  //    in the inventory, where changing it is an edit somebody signs; when a
  //    reading is wired, the same change names the regions it accompanies.
  const coverageFloor = (
    JSON.parse(readFileSync("tests/fixtures/article-evidence-regions.json", "utf8")) as { accompanied: string[] }
  ).accompanied.length;
  const full = byLevel.at(-1)!;
  assert.ok(
    full.withReading >= coverageFloor,
    `the article printed ${full.withReading} readings; the reviewed inventory records ${coverageFloor}`,
  );

  // 3. Monotonic by construction: a higher level reveals a superset of sections.
  for (const [index, reach] of byLevel.slice(1).entries()) {
    assert.ok(reach.supported >= byLevel[index].supported, `${reach.level} reveals fewer regions than ${byLevel[index].level}`);
  }

  // 4. And the spoiler gate still gates. A mutant that dropped it handed a
  //    reader at NONE every region at once while the FULL number never moved,
  //    which a FULL-only ceiling survived. Derive the expectation from the
  //    data instead of pinning a number: if the article really has sections
  //    behind a level, NONE must reveal strictly fewer regions than FULL.
  const gatedSections = (pkg.article?.sections ?? []).filter((section) => section.spoilerLevel && section.spoilerLevel !== "NONE");
  if (gatedSections.length > 0) {
    assert.ok(
      byLevel[0].supported < full.supported,
      `${gatedSections.length} sections are gated above NONE, yet NONE already reveals all ${full.supported} supported regions`,
    );
  }

  const wired = articleReadingCapableMounts();
  if (wired.length > 0) {
    // The surface wires a reading, so the count must be real: it comes from
    // rendering the note per block, above. The mount is also read from the
    // render's source, because a mount that passes no support prints nothing
    // while still satisfying the component walk.
    const rows = articleEvidenceRows(pkg, "FULL");
    const view = stripComments(readFileSync("src/components/film-article/article-view.tsx", "utf8"));
    assert.match(
      view,
      /<ClaimLedgerNote support=\{block\.support\} evidenceById=\{evidenceById\} \/>/,
      "the ledger note is mounted beside the block whose support it reports",
    );
    // Position, not presence: the note must be mounted in the component that
    // prints the block, directly after it — not once in the page or in a
    // wrapper, where the file-level match above would still hold.
    const blockView = view.slice(view.indexOf("function ArticleBlockView"),
      view.indexOf("function ArticleReadingBlock"));
    assert.match(
      blockView,
      /data-reading-block[^>]*>[\s\S]{0,200}<ClaimLedgerNote\b/,
      "the ledger note is mounted next to the paragraph it belongs to",
    );
    const printed = printedAt("FULL");
    assert.ok(printed > 0, `${wired.join(", ")} is wired to print a reading and printed none`);
    assert.ok(
      printed <= rows.length,
      `${printed} readings printed on a surface publishing ${rows.length} supported regions`,
    );
    return;
  }
  // Nothing is wired here, so the 0 stands.
  assert.equal(full.withReading, 0, "no mount on this surface is wired to print a reading");

  // How far the article is from printing one depends on which surface this
  // tree carries, and that is worth recording rather than asserting. On this
  // branch the article already composes `<DecisionModuleView module={module} />`
  // without the register, so the contract MAX1/SUPER owe an answer to costs a
  // prop. On the `max/152` lineage the article view mounts no module view at
  // all, so the same answer costs a mount. Pinning either shape would have
  // made the other one a failing test instead of a different design.
  const articleSource = stripComments(readFileSync("src/components/film-article/article-view.tsx", "utf8"));
  const unwiredMounts = [...articleSource.matchAll(/<(\w+ModuleView)\b([^>]*)>/g)]
    .filter((match) => !/context=|evidenceById=/.test(match[2]))
    .map((match) => match[1]);
  assert.ok(
    unwiredMounts.length > 0 || !/ModuleView/.test(articleSource),
    "the article mounts a module view that is neither wired nor unwired, which the walk cannot read",
  );
});

/**
 * The cut lines, so the decision is taken against numbers.
 *
 * Nothing here says which answer is right — that is the contract MAX1/SUPER
 * owe. What the suite can do is keep the options honest: each bucket is a
 * subset of the one above it, the narrowest is not empty, and none of them
 * grows without someone noticing.
 */
test("every cut line for the article caveat is counted, and the sets really nest", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const rows = articleEvidenceRows(pkg, "FULL");
  const full = articleReadingPressure(pkg, "FULL");

  // The five production numbers (115 · 78 · 54 · 31 · 23 on 2026-11-29) are
  // reported by `scripts/evidence-confidence-report.mjs`, not gated here, for
  // the reason given in the test above: they move when the article is edited,
  // and the suite should not go red because an editor added a cited paragraph.
  // What is gated is the shape SUPER's choice depends on — each cut line is a
  // real subset of the one above it, and the narrowest is a real selection.
  assert.ok(full.citing > 0, "the article cites no evidence at all, so no cut line means anything");

  // Membership, not cardinality. ENG's review of `a0979720` (7259293256)
  // showed the hole: `approximate <= low` survives an approximate region that
  // reads MEDIUM, as long as some unrelated LOW row keeps the totals apart.
  // So the subsets are checked by path.
  const paths = (predicate: (row: (typeof rows)[number]) => boolean) =>
    new Set(rows.filter(predicate).map((row) => row.path));
  const low = paths((row) => row.derived === "LOW");
  const approximate = paths((row) => row.approximate);
  const single = paths((row) => row.records === 1);
  const lowSingle = paths((row) => row.derived === "LOW" && row.records === 1);
  const approximateSingle = paths((row) => row.approximate && row.records === 1);

  const notInside = (subset: ReadonlySet<string>, superset: ReadonlySet<string>) =>
    [...subset].filter((path) => !superset.has(path));
  assert.deepEqual(notInside(approximate, low), [], "ruling 7256944353 q2: an approximate anchor is capped at LOW");
  assert.deepEqual(notInside(lowSingle, low), [], "LOW on one record is a subset of LOW");
  assert.deepEqual(notInside(lowSingle, single), [], "and of single-record supports");
  assert.deepEqual(notInside(approximateSingle, approximate), [], "approximate on one record is a subset of approximate");
  assert.deepEqual(notInside(approximateSingle, single), [], "and of single-record supports");
  assert.equal(new Set(rows.map((row) => row.path)).size, rows.length, "the walk reports each region once");

  // The counts are the sets, not a parallel tally that can drift from them.
  assert.equal(full.low, low.size);
  assert.equal(full.approximate, approximate.size);
  assert.equal(full.approximateSingleRecord, approximateSingle.size);
  assert.equal(full.citing, articleSurfaceReach(pkg, "FULL", 0).supported);

  // The selector must be able to select — proved on a fixture, not on the
  // register. ENG's second point: if a real re-check pins every approximate
  // anchor to a frame, production falls to 0, and that is the records getting
  // better, not an editorial decision to hide notes. A production floor would
  // turn an improvement into a red build.
  const fixture = [
    { path: "article.sections[0].blocks[0]", id: "fixture-0", moduleKind: "-", records: 1, derived: "LOW" as const, source: "direct" as const, approximate: true },
    { path: "article.sections[0].blocks[1]", id: "fixture-1", moduleKind: "-", records: 3, derived: "LOW" as const, source: "direct" as const, approximate: true },
    { path: "article.sections[0].blocks[2]", id: "fixture-2", moduleKind: "-", records: 1, derived: "MEDIUM" as const, source: "mediated" as const, approximate: false },
  ];
  const measured = articleReadingPressureOf("FULL", fixture);
  assert.equal(measured.citing, 3);
  assert.equal(measured.approximate, 2);
  assert.equal(measured.approximateSingleRecord, 1, "the narrowest bucket selects when such a region exists");
  assert.equal(measured.lowSingleRecord, 1);
});

test("a published sentence does not quietly stop showing the record behind it", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");

  // Why this is a list of names and not a number. The five ceilings that used
  // to stand here fired twice, both on a trial merge, and both times because
  // another branch had added citations to paragraphs that previously had
  // none. ENG then compared the two editions by id rather than by position
  // (7262709346) and found four regions added and none removed — the dozens
  // of differences a path-level diff reported were the same regions moved.
  //
  // So the asymmetry below is the point. An unrecorded citing region is work
  // and needs no edit here. A recorded one that has stopped citing is an
  // editorial retreat, and somebody has to say so in the commit that removes
  // it from the inventory.
  const inventory = JSON.parse(readFileSync("tests/fixtures/article-evidence-regions.json", "utf8")) as {
    slug: string;
    regions: string[];
  };
  assert.equal(inventory.slug, pkg.film.slug, "the inventory describes the film this test reads");

  const citing = articleCitingRegionIds(pkg);
  const diff = diffRegionInventory(inventory.regions, citing, articleRegionIds(pkg));

  assert.deepEqual(
    diff.stripped,
    [],
    `still published, no longer citing the register: ${diff.stripped.join(", ")}`,
  );
  assert.deepEqual(
    diff.deleted,
    [],
    `gone from the article; remove from the inventory and say why: ${diff.deleted.join(", ")}`,
  );

  // An anonymous region is one this gate cannot see. Today every citing
  // region in the article carries an id, and that is what makes an inventory
  // possible at all — so the day a citation is added to a nameless node, the
  // right failure is this one and not a silent gap in coverage.
  assert.deepEqual(
    anonymousCitingRegions(pkg),
    [],
    "a region cites the register under no name, so no inventory can miss its removal",
  );

  // The inventory is not allowed to be padded either: a name nobody publishes
  // cannot be defended, and a list half made of them would look like coverage.
  const published = articleRegionIds(pkg);
  assert.deepEqual(
    inventory.regions.filter((id) => !published.has(id)),
    [],
    "the inventory records regions the article does not contain",
  );

  // The comparison must be able to report, or the three empties above mean
  // nothing. Fixtures, not production: a region kept, one stripped of its
  // citation while still published, one deleted outright, one added.
  const fixture = diffRegionInventory(["kept", "stripped", "deleted"], ["kept", "fresh"], new Set(["kept", "stripped"]));
  assert.deepEqual(fixture.stripped, ["stripped"]);
  assert.deepEqual(fixture.deleted, ["deleted"]);
  assert.deepEqual(fixture.added, ["fresh"], "a new citation is reported, not failed");
  assert.deepEqual(fixture.missing, ["deleted", "stripped"]);
});

test("a one-line citation never shows a record about the film as though it were the film", () => {
  const materials = Object.keys(evidenceBasisMaterialLabels) as Array<EvidenceReviewBasis["material"]>;
  const outcomes = Object.keys(evidenceBasisOutcomeLabels) as Array<EvidenceReviewBasis["outcome"]>;
  assert.equal(materials.length, 6, "the material axis grew; every new value needs a reader's word on this line");

  // Over the whole product, not over the combinations the register happens to
  // hold today. The rule this replaced was `material === "clip-frames"`, which
  // named one material of six and covered the rest only because the live
  // records carry an outcome that is printed anyway. Nothing in the types
  // stops `interview` + `seen`, and that combination used to render as
  // «Опора · 00:19 · label» — the same line a frame off the master gets.
  const silent: string[] = [];
  for (const material of materials) {
    for (const outcome of outcomes) {
      const basis = { material, outcome, observations: 1 } as EvidenceReviewBasis;
      const qualifiers = supportLineQualifiers(basis);
      const named = qualifiers.some((qualifier) =>
        qualifier === evidenceBasisMaterialLabels[material] || qualifier === evidenceBasisOutcomeLabels[outcome]);
      if (material === "frames" && outcome === "seen") {
        assert.deepEqual(qualifiers, [], "the master, examined, is the one basis with nothing to add");
        continue;
      }
      if (qualifiers.length === 0 || !named) silent.push(`${material}/${outcome}`);
    }
  }
  assert.deepEqual(silent, [], `these bases print like a verified master frame: ${silent.join(", ")}`);

  // The same sweep found the defect twice. The basis line asked «subtitles?»
  // and let an `else` answer for the other five materials with «не
  // непрерывный просмотр» — which says the film was watched, just not end to
  // end, about a press interview and a production document. A Record keyed by
  // material cannot have an else, so the compiler asks for each value; this
  // only checks that the six answers are distinct enough to be worth asking.
  const limits = new Set(materials.map((material) => evidenceBasisLimitLabels[material]));
  assert.ok(limits.size >= 4, "the limit phrases collapse back into one default");
  for (const material of materials) {
    assert.ok(evidenceBasisLimitLabels[material].length > 0, `${material} has no limit phrase`);
  }
  for (const material of ["interview", "secondary", "production-doc"] as const) {
    assert.ok(
      !/просмотр/.test(evidenceBasisLimitLabels[material]),
      `${material} is not a viewing, and its limit phrase says it is`,
    );
  }

  // A missing basis is not a weak one, and the line says so rather than
  // leaving the reader to assume the strongest case.
  assert.deepEqual(supportLineQualifiers(undefined), ["основа не записана"]);

  // Redundancy is the other failure: «встроенные субтитры · подтверждено по
  // тексту субтитров» says it twice. The exemption is data, so this checks the
  // data and not the formatter's cleverness.
  assert.deepEqual(
    supportLineQualifiers({ material: "subtitle-track", outcome: "subtitle", observations: 1 } as EvidenceReviewBasis),
    [evidenceBasisOutcomeLabels.subtitle],
    "an outcome that already names its material does not get the material twice",
  );

  // And no surface writes its own. Stated as a shape rather than as a count
  // of calls in one file: `max/152` rewrites the article view without a
  // citation line at all, and a test that demanded two calls there would be
  // red on a different design rather than on a defect — the mistake this
  // suite made with the article ceilings. So the positive half is conditional
  // on the line existing, and the negative half sweeps every component.
  const componentSources = globSync("src/components/**/*.tsx")
    .map((file) => [file, stripComments(readFileSync(file, "utf8"))] as const);
  const handWritten = componentSources
    .filter(([, source]) => /material === "[a-z-]+"\s*\?\s*["`][^"`]*["`]\s*:/.test(source))
    .map(([file]) => file);
  assert.deepEqual(handWritten, [], `a per-record material caveat is written by hand in: ${handWritten.join(", ")}`);

  const articleSource = stripComments(readFileSync("src/components/film-article/article-view.tsx", "utf8"));
  if (/Опора ·/.test(articleSource)) {
    assert.match(articleSource, /supportLineQualifiers\(/, "the citation line exists and does not use the shared rule");
  }

  // Over the published register: every record that is not a verified master
  // frame carries a qualifier, and the ones that carry none are exactly the
  // master frames. Stated as a partition so a record cannot drift into the
  // silent group unnoticed.
  for (const pkg of filmPackages) {
    for (const record of pkg.evidence ?? []) {
      const basis = record.basis;
      const weakened = Boolean(basis?.refusedAncestor) || Boolean(basis?.inheritedFrom) || basis?.anchorRelation === "between";
      const unqualified = basis?.material === "frames" && basis.outcome === "seen" && !weakened;
      assert.equal(
        supportLineQualifiers(basis).length === 0,
        unqualified,
        `${pkg.film.slug}/${record.id}: silence on the citation line must mean a master frame with nothing recorded against it`,
      );
    }
  }

  // The three recorded weaknesses reach the line too. Each was printed on the
  // dossier card and on the timeline item and omitted from the paragraph
  // citation, which is the line most readers of the article ever see: the
  // citation was most confident exactly where the record was thinnest. Six
  // article regions cite the one record with a refused ancestor.
  const master = { material: "frames", outcome: "seen", observations: 1 } as const;
  const weaknesses = [
    [{ ...master, refusedAncestor: "truman-rs-x" }, evidenceBasisCaveatLabels.refusedAncestor],
    [{ ...master, inheritedFrom: "truman-rs-y" }, evidenceBasisCaveatLabels.inheritedFrom],
    [{ ...master, anchorRelation: "between" as const }, evidenceBasisCaveatLabels.anchorBetween],
  ] as const;
  for (const [basis, label] of weaknesses) {
    assert.deepEqual(
      supportLineQualifiers(basis as EvidenceReviewBasis),
      [label],
      "a recorded weakness of the strongest basis still reaches the citation line",
    );
  }

  // And every surface says it the same way. Three of them used to disagree —
  // «исходная формулировка отклонена проверкой и переписана» on the dossier
  // card, «исходная запись отклонена и переписана» under a timeline item,
  // «переписана после отказа» on the evidence map — and the first two do not
  // mean the same thing: the ledger refused a formulation, not the record.
  const phrasings = componentSources
    .filter(([, source]) => /refusedAncestor\s*\?\s*["`][^"`]*[а-яА-Я]/.test(source))
    .map(([file]) => file);
  assert.deepEqual(phrasings, [], `a refused ancestor is worded by hand in: ${phrasings.join(", ")}`);
  for (const [file, source] of componentSources) {
    if (!/refusedAncestor|inheritedFrom|anchorRelation/.test(source)) continue;
    assert.match(source, /evidenceBasisCaveatLabels/, `${file} reads a recorded weakness and words it itself`);
  }
});

test("a drawing says it is a drawing to a reader who cannot see the plate", () => {
  // The site publishes no frames of the film, and every picture on it carries
  // a visible plate saying so. The plates are chrome and are being removed by
  // the current cleanup; the sentence is not chrome, because a reader using a
  // screen reader never had the plate. Measured before this test existed: all
  // sixteen generated manifests described a photorealistic scene and none of
  // their accessible names said it was a drawing. The denial lived in four
  // render-time prefixes and in the plates, both of which a sweep can delete.
  const manifests = [...articleIllustrations, ...filmHomeAssets];
  const generated = manifests.filter((manifest) => manifest.provenance.sourceKind === "generated" && !manifest.decorative);
  assert.ok(generated.length >= 13, `only ${generated.length} generated manifests found; the registry moved`);

  const silent = generated.filter((manifest) => !statesNotAFrame(manifest.alt)).map((manifest) => manifest.id);
  assert.deepEqual(silent, [], `generated pictures whose accessible name never says so: ${silent.join(", ")}`);

  // The data is right today; the rule is what keeps it right. A validator that
  // accepts a silent generated manifest would let the next one through.
  const base = {
    schemaVersion: 1 as const,
    id: "probe",
    role: "hero" as const,
    title: "Probe",
    aspectRatio: 2,
    focalPoint: { x: 0.5, y: 0.5 },
    variants: [{ id: "display", purpose: "display" as const, src: "/a.webp", format: "webp" as const, width: 1200, height: 600 }],
    provenance: { sourceKind: "generated" as const, generator: "g", promptVersion: "v1", createdAt: "2026-09-14" },
  };
  const silentErrors = validateVisualAssetManifest({ ...base, alt: "Человек идёт по пустой улице под огромным небом" });
  assert.ok(
    silentErrors.some((error) => error.includes("not a frame of the film")),
    "the validator accepts a generated picture that never says it is one",
  );
  assert.deepEqual(
    validateVisualAssetManifest({ ...base, alt: `${generatedImageProvenance} Человек идёт по пустой улице` }).filter((error) => error.includes("not a frame")),
    [],
    "the validator rejects a manifest that does say so",
  );

  // Idempotent, because the sentence can now arrive from the manifest and from
  // a caller that still prepends it, and a reader should hear it once.
  const once = accessibleImageAlt("Человек на улице");
  assert.equal(accessibleImageAlt(once), once, "the provenance sentence is spoken twice");
  assert.ok(statesNotAFrame(once));
  assert.equal(accessibleImageAlt("Кадр из фильма", "licensed"), "Кадр из фильма", "a licensed frame is not relabelled a drawing");

  // And no surface writes the sentence itself any more, so removing the plates
  // cannot take it with them.
  const sources = globSync("src/**/*.tsx").map((file) => [file, stripComments(readFileSync(file, "utf8"))] as const);
  // Line-bounded, and the brace arm must tolerate a `${...}` closing brace:
  // the homepage fallback hid its hand-written sentence behind exactly that.
  const handWritten = sources
    .filter(([, source]) => /alt=(?:"[^"\n]*|\{[^\n]*)не кадр/.test(source))
    .map(([file]) => file);
  assert.deepEqual(handWritten, [], `an accessible name is given its provenance by hand in: ${handWritten.join(", ")}`);

  // The other way to lose it: hand a picture a literal accessible name that
  // the manifest already owns. Four homepage frames did exactly that, and the
  // sentence sat in the manifest while the page overrode it with the same
  // description minus the provenance. A literal alt cannot be checked against
  // the asset it describes, so it is the shape that is banned, not a wording.
  const literalAlts = sources
    .flatMap(([file, source]) => [...source.matchAll(/alt="([^"]{12,})"/g)].map((match) => `${file}: ${match[1].slice(0, 40)}`))
    .filter((entry) => !entry.includes("не кадр"));
  assert.deepEqual(
    literalAlts,
    [],
    `a picture is given a literal accessible name instead of its manifest's: ${literalAlts.join(" | ")}`,
  );
});

test("a claim with no stated grade still says how strong its records are", () => {
  // Not every claim on the site stores a confidence. A story beat is a
  // sentence with citations and no grade field, and the catalogue branch
  // (`e81caa50`) already renders the ledger note beside such beats — which is
  // why `stated` is optional here rather than in a merge commit nobody
  // reviews. The question this pins is what the note says when there is
  // nothing to agree with.
  //
  // Two answers are wrong. Silence puts the gap back in the appendix the
  // ruling took it out of. A count — «опоры прочитаны: 2 записи» — reads the
  // same for a watched second and a subtitle cue, which tells the reader how
  // many supports a claim has, not how strong they are. So the note prints
  // the reading itself.
  const records = new Map<string, { basis?: EvidenceReviewBasis }>([
    ["watched", { basis: basis({ outcome: "seen" }) }],
    ["cue", { basis: basis({ material: "subtitle-track", outcome: "subtitle" }) }],
    ["unexamined", {}],
  ]);
  const note = (evidenceIds: string[], stated?: "HIGH" | "MEDIUM" | "LOW") =>
    renderToStaticMarkup(createElement(ClaimLedgerNote, { stated, support: { evidenceIds }, evidenceById: records }));

  const strong = note(["watched"]);
  const weaker = note(["cue"]);
  assert.match(strong, /проверки дают/, "a claim without a stored grade prints no reading at all");
  assert.notEqual(
    visibleText(strong),
    visibleText(weaker),
    "a watched second and a subtitle cue read the same: the line is counting records, not weighing them",
  );

  // The unread case still answers the same way it does for a graded claim:
  // an address, not a grade invented for the occasion.
  assert.match(note(["unexamined"]), /не записана/);

  // And a stated grade still gets the comparison, so the new door did not
  // replace the old one.
  assert.match(note(["watched"], "HIGH"), /подтверждают/);
  assert.match(note(["cue"], "HIGH"), /проверки дают/);
});

test("the text of a rendering is read, not cleaned", () => {
  // This pins the helper the assertions above lean on, and it exists because
  // CodeQL was right about the shape of the old one. A single pass that
  // deletes every `<…>` is how most code takes tags out of markup, and on
  // `<scr<x>ipt>alert(1)</scr<x>ipt>` it returns «ipt>alert(1)ipt>» — the
  // inner brackets are consumed as a tag and the outer ones close around what
  // is left. Used on our own rendered output the difference never shows; used
  // as a sanitiser it is the bug the query is named after. Counting depth has
  // no such seam, and the suite is entitled to know which one it is using.
  assert.equal(visibleText('<p class="claimLedger">проверки дают: низкая</p>'), "проверки дают: низкая");
  assert.equal(visibleText("<p><span>a</span>b</p>"), "ab", "a tag inside a tag loses its text");
  assert.equal(visibleText("<scr<x>ipt>alert(1)</scr<x>ipt>"), "alert(1)", "nested brackets re-form a tag");
  assert.equal(visibleText("без разметки"), "без разметки");
});

test("the materials a check can be made of are not narrowed to make a stale table compile", () => {
  // The integration brief (docs/107 §2) tells the integrator that the merged
  // tree loses three keys of the source dictionary and to «reduce it to one
  // set — main already has it». Main does not: `src/lib/evidence-reliability.ts`
  // does not exist in the release commit, and the older table is a stale copy
  // of this file on the catalogue branch (docs/114). Read literally, the
  // instruction has a second solution that also makes `tsc` go quiet —
  // delete `interview`, `secondary` and `production-doc` from the union until
  // the three-key table fits. That is not a merge resolution, it is a change
  // to what the register is allowed to record, and no compiler would object.
  //
  // So the union is pinned from the other side, with a reason per member.
  // Removing one of these makes this object have an unknown property and the
  // build names it; adding one leaves the object incomplete and the build
  // asks what it is. Three of the six carry no record today — that is the
  // point: an axis that only admits the materials already used cannot refuse
  // the first record of a new kind.
  const whyEachMaterialExists: Record<EvidenceReviewBasis["material"], string> = {
    frames: "кадры фильма — прямое наблюдение, против которого меряются остальные",
    "clip-frames": "кадры фрагмента: наблюдение, но окно уже целого фильма",
    "subtitle-track": "дорожка субтитров: слова есть, сцену никто не видел",
    interview: "слова участника съёмок — рассказ о фильме, а не фильм",
    secondary: "чужой разбор: запись о фильме, прошедшая через автора",
    "production-doc": "производственный документ: намерение, а не экран",
  };
  assert.deepEqual([...MATERIALS].sort(), Object.keys(whyEachMaterialExists).sort(),
    "the suite's list of materials and the union have drifted apart");

  // And each one must already have an answer on the source axis, because the
  // table that holds those answers is keyed by this union.
  const distances = MATERIALS.map((material) => [material, evidenceReliability(basis({ material }))?.source] as const);
  assert.deepEqual(distances.filter(([, source]) => !source).map(([material]) => material), [],
    "a material with no declared distance from the film");
  assert.deepEqual(
    distances.filter(([material]) => material !== "frames" && material !== "clip-frames").map(([, source]) => source),
    ["mediated", "mediated", "reported", "reported"],
    "a record about the film is being filed as direct observation of it",
  );
});

/**
 * The note's own rule spends vertical margin and a measure. Both are ignored
 * on a non-replaced inline box, so this is a pin on the box, not on the tag.
 *
 * Round 14 put the reading on its own line, and the stylesheet pays for that
 * line with `margin: 0.45rem 0 0` and `max-width: 46ch`. A browser honours
 * neither on an inline element: the sentence glues itself to the end of the
 * claim it qualifies and runs the full width of its container. The page still
 * renders, every other test still passes — the class is there, the font-size
 * is there, the words are there — and the owner's ruling («alongside, as its
 * own neutral line») quietly stops being true.
 *
 * This is not hypothetical. The catalogue branch renders the same note as a
 * `<span>` and solves the caption-size problem in CSS; in a merged tree the
 * stylesheet and the element would come from different sides. So the test
 * does not demand `<p>` — it demands that whatever box the note renders as
 * can honour the properties its own rule declares.
 */
test("the line the stylesheet pays for is a line the box can actually take", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const context: FilmModuleRenderContext = {
    evidenceById: new Map((pkg.evidence ?? []).map((record) => [record.id, record])),
    spoilerLevel: "FULL",
  };
  const renderOne = (item: FilmModule): string | null => {
    switch (item.kind) {
      case "family-youth": return renderToStaticMarkup(createElement(FamilyYouthModuleView, { module: item, context }));
      case "decision": return renderToStaticMarkup(createElement(DecisionModuleView, { module: item, context }));
      case "moral-analysis": return renderToStaticMarkup(createElement(MoralAnalysisModuleView, { module: item, context }));
      default: return null;
    }
  };

  const tags = new Set<string>();
  for (const moduleItem of pkg.modules ?? []) {
    const html = renderOne(moduleItem) ?? "";
    for (const match of html.matchAll(/<([a-zA-Z][\w-]*)[^>]*class="claimLedger"/g)) tags.add(match[1].toLowerCase());
  }
  assert.ok(tags.size > 0, "sanity: the published film prints at least one reading");

  // Non-replaced inline boxes: the list is deliberately short and explicit,
  // because being wrong in the other direction (calling a block inline) would
  // fail a correct tree.
  const inlineBoxes = new Set(["span", "a", "em", "strong", "i", "b", "small", "label", "code", "abbr"]);
  const rule = /\.claimLedger\s*\{([^}]*)\}/.exec(readFileSync("src/styles/modules/analysis.css", "utf8"))?.[1] ?? "";
  assert.ok(rule.trim(), "sanity: the reading has a rule of its own to read");

  /** Properties a non-replaced inline box ignores, with what the reader loses. */
  const ignoredWhenInline: Array<[RegExp, string]> = [
    [/(^|;)\s*margin\s*:\s*[^;]*(\d|auto)/, "the blank line above the reading"],
    [/(^|;)\s*margin-(top|bottom)\s*:/, "the blank line above the reading"],
    [/(^|;)\s*(max-)?width\s*:/, "the measure that keeps it to one short line"],
    [/(^|;)\s*(max-)?height\s*:/, "its own height"],
    [/(^|;)\s*padding-(top|bottom)\s*:/, "the space it reserves above and below"],
  ];
  const spent = ignoredWhenInline.filter(([property]) => property.test(rule)).map(([, loss]) => loss);
  const declaresBox = /(^|;)\s*display\s*:\s*(block|flow-root|inline-block|grid|flex|list-item)/.test(rule);
  const inlineTags = [...tags].filter((tag) => inlineBoxes.has(tag));

  assert.deepEqual(
    spent.length > 0 && !declaresBox ? inlineTags : [],
    [],
    `.claimLedger spends ${spent.join(" and ")} on a box that cannot take it: the reading renders as `
      + `<${inlineTags.join(">, <")}>. Give the rule an explicit display, or render the note as a block element.`,
  );

  // And the converse, so the pin cannot be satisfied by deleting the rule:
  // the line the ruling asked for is a line, and something has to pay for it.
  assert.ok(
    spent.length > 0 || declaresBox,
    "the reading no longer claims a line of its own — neither margin, nor measure, nor display",
  );
});

test("a supported module prints its reading, and the modules that held support without one are closed", () => {
  // The gap: `checkSupport` in the publish gate has demanded canonical support
  // for a real-film Story summary, every story beat, a relationship summary and
  // an autopsy since the contracts were written, and the renderers that received
  // that support printed none of it. A claim whose qualification the reader
  // cannot see is the asymmetry ruling 7256944353 forbids, whatever the data says.
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const evidenceById = new Map((pkg.evidence ?? []).map((record) => [record.id, record]));
  const context: FilmModuleRenderContext = { evidenceById };
  const notes = (html: string) => [...html.matchAll(/<p class="claimLedger"[\s\S]*?<\/p>/g)].map((m) => m[0]);

  const story = pkg.modules?.find((module) => module.kind === "story");
  assert.ok(story && story.kind === "story", "the published package carries a story module");
  const storyHtml = renderToStaticMarkup(createElement(StoryModuleView, { module: story, context }));
  const supportedBeats = story.beats.filter((beat) => beat.support?.evidenceIds.length).length;
  assert.ok(supportedBeats > 0, "sanity: the story module cites evidence at beat level");
  assert.equal(notes(storyHtml).length, supportedBeats + (story.summarySupport?.evidenceIds.length ? 1 : 0),
    "every supported story beat and the summary print their reading");
  assert.match(storyHtml, /class="claimLedgerScope"/,
    "a note beside a list of beats names the beat it measures");

  const autopsy = pkg.modules?.find((module) => module.kind === "autopsy");
  assert.ok(autopsy && autopsy.kind === "autopsy", "the published package carries an autopsy module");
  const autopsyHtml = renderToStaticMarkup(createElement(AutopsyModuleView, { module: autopsy, context }));
  const autopsyNotes = notes(autopsyHtml);
  assert.equal(autopsyNotes.length, 1, "the autopsy prints exactly one reading");
  // The schema routes an autopsy's evidence through `anchors[].evidenceId`, so a
  // renderer that consults only `support` reads nothing and stays silent.
  assert.ok(autopsy.anchors && autopsy.anchors.length > 0, "sanity: the autopsy anchors its evidence");
  assert.match(autopsyNotes[0]!, /data-derived="(LOW|MEDIUM|unrecorded)"/,
    "the reading is derived from the anchors, not absent");
  // A derived grade printed beside the stated one would be the dashboard the
  // ruling refuses; `confidenceLabels` is what prints a stated grade.
  assert.doesNotMatch(autopsyHtml, /Достоверность/,
    "the autopsy does not print a stated grade the anchoring reading contradicts");
});

test("an unstated unrecorded field is unknown, not signed", () => {
  // The three states of `unrecorded`, which the code used to read as two:
  //   []          -> complete; the ledger says who and when
  //   [something] -> a step down, never the floor
  //   undefined   -> the ledger does not say. NOT "signed".
  //
  // The old code was `basis.unrecorded?.length ? penalty : recorded`, so a field
  // nobody set earned full confidence: absence of evidence about the check was
  // treated as evidence it was signed. Every basis built by reviewBasis() sets
  // the list, so real data never showed it — which is exactly why it needed a
  // test rather than a review.
  const unknown = basis({ outcome: "seen", unrecorded: undefined });
  assert.equal(evidenceReliability(unknown)?.information, 2, "an unknown signature is not a full result");
  assert.equal(deriveConfidence(unknown), "MEDIUM");
  assert.notEqual(deriveConfidence(unknown), "HIGH", "unknown must never read as signed");

  // Positive control: the complete record still reaches the top, or the fix
  // would have just made everything worse.
  assert.equal(deriveConfidence(basis({ outcome: "seen", unrecorded: [] })), "HIGH");
  // And unknown is not the same as "something is missing" — both cost a step,
  // but only one of them is known.
  assert.equal(
    deriveConfidence(basis({ outcome: "seen", unrecorded: ["reviewer"] })),
    deriveConfidence(unknown),
    "unknown and partially recorded sit on the same rung; the difference is in what is reported, not the grade",
  );
});

/**
 * `unrecorded` used to be the literal ["reviewer", "date"] that reviewBasis()
 * assigned to every basis. That was true of today's ledger and false as an
 * invariant: the register could never stop claiming it was unsigned, because the
 * claim was not read from any field. These tests hold the derivation instead.
 */
test("the unrecorded notice is derived from the record, not fixed to it", () => {
  const frames = [{ frameTimeSeconds: 100 }, { frameTimeSeconds: 140 }];

  // Today's ledger: nobody and no date. The notice is right, and now it is earned.
  const unsigned = reviewBasis({ status: "VISUAL_CONFIRMED", frames });
  assert.deepEqual(unsigned?.unrecorded, ["reviewer", "date"]);

  // A record that names its reviewer loses exactly that half of the notice.
  const signed = reviewBasis({ status: "VISUAL_CONFIRMED", frames, reviewedBy: "Редакция" });
  assert.deepEqual(signed?.unrecorded, ["date"], "a named reviewer is no longer missing");

  // A complete signature drops the notice entirely — the state the old constant
  // made unreachable.
  const complete = reviewBasis({
    status: "VISUAL_CONFIRMED",
    frames,
    reviewedBy: "Редакция",
    reviewedAt: "2026-12-06",
  });
  assert.deepEqual(complete?.unrecorded, [], "a signed record may not call itself unrecorded");

  // Whitespace is not a name. A field that is only spaces must not buy silence.
  const blank = reviewBasis({ status: "VISUAL_CONFIRMED", frames, reviewedBy: "   " });
  assert.deepEqual(blank?.unrecorded, ["reviewer", "date"], "blank text is not a signature");

  // ...and the graded consequence follows the data rather than the constant.
  assert.equal(deriveConfidence(unsigned!), "MEDIUM");
  assert.equal(deriveConfidence(complete!), "HIGH");
});

test("a recorded signature is read, and a malformed one is reported", () => {
  // `seen` is only coherent on picture material; the audit says so, and this
  // fixture must satisfy the audit before it can test the signature rules.
  const base = { observations: 2, outcome: "seen" as const, material: "frames" as const };
  const record = (basisOverride: Record<string, unknown>) =>
    ({ id: "r", basis: { ...base, ...basisOverride } }) as never;

  const codes = (b: Record<string, unknown>) =>
    auditEvidenceBasis([record(b)]).map((f) => f.code);

  // Positive control: a well-formed signature is silent.
  assert.deepEqual(codes({ unrecorded: [], reviewedBy: "Редакция", reviewedAt: "2026-12-06" }), []);

  // A blank name is not a signature, and saying so beats grading it.
  assert.ok(codes({ unrecorded: ["reviewer"], reviewedBy: "  " }).includes("signature-malformed"));

  // 2026-02-30 is a date that does not exist; the byline rule is the same one.
  assert.ok(codes({ unrecorded: [], reviewedBy: "Редакция", reviewedAt: "2026-02-30" }).includes("signature-malformed"));

  // The notice and the data must not disagree about the same field.
  assert.ok(
    codes({ unrecorded: ["reviewer"], reviewedBy: "Редакция" }).includes("unrecorded-contradicted"),
    "claiming the reviewer is missing while naming one is a contradiction, not a detail",
  );
});

/**
 * The round trip, which is where the signature was actually lost.
 *
 * PROVENANCE reproduced it on a pure-function call: `reviewBasis` read
 * reviewedBy/reviewedAt to decide `unrecorded`, then returned a basis carrying
 * neither. The confidence grade said HIGH — a signed result — while the object
 * held no signature to inspect, and the auditor could not flag a malformed date
 * it never received. Testing the auditor on a hand-built basis (as the earlier
 * test does) cannot see this, because the hand-built basis has the field the
 * producer drops. So this walks the real chain end to end.
 */
test("a signature survives producer -> confidence -> audit", () => {
  const frames = [{ frameTimeSeconds: 100 }];
  const produced = (entry: Record<string, unknown>) =>
    reviewBasis({ status: "VISUAL_CONFIRMED", frames, ...entry })!;

  // Valid signature: carried, graded HIGH, and the auditor finds nothing.
  const valid = produced({ reviewedBy: "Редакция", reviewedAt: "2026-12-06" });
  assert.equal(valid.reviewedBy, "Редакция", "the producer must copy the name it read");
  assert.equal(valid.reviewedAt, "2026-12-06", "and the date");
  assert.deepEqual(valid.unrecorded, []);
  assert.equal(deriveConfidence(valid), "HIGH");
  const record = (basis: unknown) => ({ id: "r", basis }) as never;
  assert.deepEqual(auditEvidenceBasis([record(valid)]), []);

  // Impossible date: it must reach the auditor, or the auditor is decoration.
  const impossible = produced({ reviewedBy: "Редакция", reviewedAt: "2026-02-30" });
  assert.equal(impossible.reviewedAt, "2026-02-30", "a wrong date is still what the ledger said");
  assert.ok(
    auditEvidenceBasis([record(impossible)]).some((f) => f.code === "signature-malformed"),
    "the auditor can only reject 2026-02-30 if the producer hands it over",
  );

  // Partial: a name with no date loses exactly the date half.
  const partial = produced({ reviewedBy: "Редакция" });
  assert.equal(partial.reviewedBy, "Редакция");
  assert.equal(partial.reviewedAt, undefined);
  assert.deepEqual(partial.unrecorded, ["date"]);
  assert.equal(deriveConfidence(partial), "MEDIUM");

  // Missing: today's real ledger. Still unsigned, and nothing is invented.
  const missing = produced({});
  assert.equal(missing.reviewedBy, undefined);
  assert.equal(missing.reviewedAt, undefined);
  assert.deepEqual(missing.unrecorded, ["reviewer", "date"]);
  assert.equal(deriveConfidence(missing), "MEDIUM");

  // Blank text is not a signature and must not be promoted into one by the copy.
  const blank = produced({ reviewedBy: "   ", reviewedAt: "" });
  assert.equal(blank.reviewedBy, undefined, "whitespace must not become a recorded name");
  assert.deepEqual(blank.unrecorded, ["reviewer", "date"]);
});

test("a signature dated before the observation it signs is refused", () => {
  const record = (basis: Record<string, unknown>) =>
    ({
      id: "r",
      basis: { observations: 1, outcome: "seen", material: "frames", unrecorded: [], ...basis },
    }) as never;

  // Signing a check before the check happened is not a signature.
  assert.ok(
    auditEvidenceBasis([record({ reviewedBy: "Редакция", reviewedAt: "2026-12-01", observedAt: "2026-12-06" })])
      .some((f) => f.code === "signature-malformed"),
    "an endorsement dated before its observation has the order backwards",
  );

  // Same day and after are both fine: a reviewer may sign the day they looked.
  assert.deepEqual(
    auditEvidenceBasis([record({ reviewedBy: "Редакция", reviewedAt: "2026-12-06", observedAt: "2026-12-06" })]),
    [],
  );
  assert.deepEqual(
    auditEvidenceBasis([record({ reviewedBy: "Редакция", reviewedAt: "2026-12-07", observedAt: "2026-12-06" })]),
    [],
  );
  // Absent observedAt: nothing to compare, so nothing is claimed.
  assert.deepEqual(
    auditEvidenceBasis([record({ reviewedBy: "Редакция", reviewedAt: "2026-12-01" })]),
    [],
  );
});
