import test from "node:test";
import assert from "node:assert/strict";
import {
  deriveConfidence,
  evidenceReliability,
  type EvidenceInformationLevel,
  type EvidenceSourceClass,
} from "../src/lib/evidence-reliability";
import type { EvidenceReviewBasis } from "../src/lib/film-package";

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
const basis = (overrides: Partial<EvidenceReviewBasis> = {}): EvidenceReviewBasis => ({
  material: "frames",
  observations: 1,
  outcome: "seen",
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

test("an unrecorded reviewer or date lowers any outcome to LOW", () => {
  for (const material of MATERIALS) {
    for (const outcome of OUTCOMES) {
      for (const unrecorded of [["reviewer"], ["date"], ["reviewer", "date"]] as EvidenceReviewBasis["unrecorded"][]) {
        const incomplete = basis({ material, outcome, unrecorded });
        assert.equal(
          evidenceReliability(incomplete)?.information,
          3,
          `${material}/${outcome}/${unrecorded?.join("+")}: an unsigned check is not a settled one`,
        );
        assert.equal(deriveConfidence(incomplete), "LOW", `${material}/${outcome}: unrecorded fields must read as LOW`);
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

test("a record with no basis has no reliability and no confidence", () => {
  // 38 of 54 registry records carry no ledger entry. Missing stays missing:
  // no exception, no invented middle of the scale.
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
      assert.ok([1, 2, 3].includes(reliability.information), `${material}/${outcome}: unknown information level`);
      assert.ok(["HIGH", "MEDIUM", "LOW"].includes(deriveConfidence(basis({ material, outcome })) ?? ""), `${material}/${outcome}: a present basis always has a confidence`);

      // The two axes agree, in one direction only: the confidence word is the
      // information level and nothing else.
      const confidence = deriveConfidence(basis({ material, outcome }));
      assert.equal(confidence, { 1: "HIGH", 2: "MEDIUM", 3: "LOW" }[reliability.information]);

      seenSources.add(reliability.source);
      seenLevels.add(reliability.information);
      combinations += 1;
    }
  }

  assert.equal(combinations, 24, "6 materials × 4 outcomes");
  assert.deepEqual([...seenSources].sort(), ["direct", "mediated", "reported"], "every source class is reachable");
  assert.deepEqual([...seenLevels].sort(), [1, 2, 3], "every information level is reachable");
});
