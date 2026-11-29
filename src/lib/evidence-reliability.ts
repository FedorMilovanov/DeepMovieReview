import type { ClaimSupport, Confidence, EvidenceReviewBasis } from "./film-package";

/**
 * Reliability of a review basis, read on two independent axes.
 *
 * One word cannot carry two different answers. A frame the ledger never signed
 * and a stranger's retelling are both «weaker», but not in the same way: the
 * first is the film with an incomplete record, the second is someone else's
 * account of it. Collapsing them into a single `Confidence` is how a scale ends
 * up with 95 % of its values at the top — a label that distinguishes nothing.
 *
 * So the basis is read twice:
 *
 * - `source` — how far the examined material sits from the film itself;
 * - `information` — how much the recorded check actually settles.
 *
 * Both functions here are pure: they read no registry, no film data and no
 * clock, and they never invent a basis for a record that has none.
 */

/** Distance between the examined material and the film. */
export type EvidenceSourceClass =
  /** The picture itself was looked at. */
  | "direct"
  /** Words carried by the edition or by a participant — text, not image. */
  | "mediated"
  /** Somebody else's record about the film. */
  | "reported";

/**
 * How much the recorded check settles: `1` strongest, `3` weakest.
 *
 * Deliberately not a percentage. Three steps are what the ledger can actually
 * support; a finer number would be invented precision.
 */
export type EvidenceInformationLevel = 1 | 2 | 3;

export type EvidenceReliability = {
  source: EvidenceSourceClass;
  information: EvidenceInformationLevel;
};

/**
 * Source axis. Keyed by every material, so a new material cannot be added
 * without deciding, in this table, how close to the film it stands.
 */
const SOURCE_BY_MATERIAL: Record<EvidenceReviewBasis["material"], EvidenceSourceClass> = {
  frames: "direct",
  "clip-frames": "direct",
  "subtitle-track": "mediated",
  interview: "mediated",
  secondary: "reported",
  "production-doc": "reported",
};

/**
 * Information axis, before the completeness penalty.
 *
 * `subtitle` is never `1`: the text of a cue is evidence that the words exist,
 * not that anybody saw the shot or heard the line. `refused` and `pending` sit
 * at `3` together because neither of them is a result a claim may lean on —
 * though they remain different answers, and `outcome` keeps saying which.
 */
const INFORMATION_BY_OUTCOME: Record<EvidenceReviewBasis["outcome"], EvidenceInformationLevel> = {
  seen: 1,
  subtitle: 2,
  refused: 3,
  pending: 3,
};

/**
 * What an unsigned check costs: one step down, never a drop to the floor.
 *
 * The ledger has never recorded who reviewed a record or when, so
 * `evidence-review.ts` marks every basis it builds with
 * `unrecorded: ["reviewer", "date"]`. A penalty that sent all of them to `3`
 * would read 53 of Film 001's 53 records as LOW — the same dead scale as the
 * 40-HIGH-out-of-44 it replaced, only pointing the other way.
 *
 * One step says the true thing instead: a missing signature cannot tell a good
 * check from no check at all, so it cannot leave a result at the top — but it
 * also does not turn a frame somebody looked at into a subtitle nobody read,
 * or a subtitle into a refusal. The gap between outcomes survives the penalty;
 * only the top of the scale closes until the ledger starts signing.
 */
const UNSIGNED_INFORMATION: Record<EvidenceInformationLevel, EvidenceInformationLevel> = {
  1: 2,
  2: 3,
  3: 3,
};

const CONFIDENCE_BY_INFORMATION: Record<EvidenceInformationLevel, Confidence> = {
  1: "HIGH",
  2: "MEDIUM",
  3: "LOW",
};

/**
 * Read a basis on both axes.
 *
 * Returns `null` for a record with no basis. That is not a defensive default:
 * most records in the registry carry no ledger entry at all, and a missing
 * check must stay visible as missing instead of being guessed into the middle
 * of the scale.
 *
 * A non-empty `unrecorded` costs the information axis exactly one step: a
 * result nobody is recorded as having produced, on no recorded date, is not a
 * signed check and cannot stand at the top — but it is still the check it was,
 * and an unsigned look at the picture is not the same thing as a refusal. The
 * source axis is untouched by it: who filled the ledger in does not move the
 * material closer to or further from the film.
 */
export function evidenceReliability(basis?: EvidenceReviewBasis): EvidenceReliability | null {
  if (!basis) return null;
  const recorded = INFORMATION_BY_OUTCOME[basis.outcome];
  return {
    source: SOURCE_BY_MATERIAL[basis.material],
    information: basis.unrecorded?.length ? UNSIGNED_INFORMATION[recorded] : recorded,
  };
}

/**
 * The confidence that follows from a basis.
 *
 * Confidence is derived from the information axis only: how close the material
 * is to the film is reported separately, as `source`, instead of being folded
 * into the same word. `null` keeps «no basis recorded» distinct from LOW.
 *
 * Nothing in the data is rewritten by this function yet — the stored values are
 * still hand-written, and recomputing them is a separate, reviewable commit.
 * On Film 001 as it stands that recomputation would read 30 records MEDIUM and
 * 23 LOW, with no HIGH at all: not a verdict on the analysis, but on a ledger
 * that signs nothing. The scale starts separating again the day a check
 * records who ran it and when.
 */
export function deriveConfidence(basis?: EvidenceReviewBasis): Confidence | null {
  const reliability = evidenceReliability(basis);
  return reliability ? CONFIDENCE_BY_INFORMATION[reliability.information] : null;
}

/** How far from the film a claim stands: its furthest cited material. */
const SOURCE_DISTANCE: Record<EvidenceSourceClass, number> = { direct: 0, mediated: 1, reported: 2 };

export type ClaimReliability = {
  /** The weakest cited record decides. */
  confidence: Confidence;
  information: EvidenceInformationLevel;
  /** The furthest cited material from the film, not an average. */
  source: EvidenceSourceClass;
  /** How many supporting records were read to get here. */
  records: number;
  /**
   * Cited counter-records. Counted and handed back, never folded into the
   * grade: what a contradiction does to a claim is an editorial judgement, and
   * a function that quietly subtracted a step would be making it in the dark.
   */
  counterevidence: number;
};

/**
 * The confidence a claim can draw from the records it cites.
 *
 * The stored `confidence` fields are claim-level: each sits next to a
 * `support`, not inside an evidence record. So recomputing them is not
 * `deriveConfidence` applied 44 times — it is this: read every cited record,
 * and let the weakest one set the grade. A claim is not as strong as its best
 * support; one unverified leg is enough to make the whole thing wobble.
 *
 * Returns `null`, never a grade, when:
 *
 * - the claim cites nothing — there is no evidence to read, and LOW would be a
 *   statement about the evidence rather than about its absence;
 * - a cited id is not in the register, or the record it names has no basis.
 *   An unexamined record is unknown, not weak, and a scale that quietly reads
 *   «we did not look» as «we looked and it was poor» is the same lie as the
 *   one this module exists to remove.
 *
 * Pure: the caller supplies the records, so the function stays out of the
 * registry and can be run over any package, fixture or hypothetical.
 */
export function claimReliability(
  support: ClaimSupport | undefined,
  recordsById: ReadonlyMap<string, { basis?: EvidenceReviewBasis }>,
): ClaimReliability | null {
  if (!support || support.evidenceIds.length === 0) return null;

  let information: EvidenceInformationLevel = 1;
  let source: EvidenceSourceClass = "direct";
  for (const id of support.evidenceIds) {
    const reliability = evidenceReliability(recordsById.get(id)?.basis);
    if (!reliability) return null;
    if (reliability.information > information) information = reliability.information;
    if (SOURCE_DISTANCE[reliability.source] > SOURCE_DISTANCE[source]) source = reliability.source;
  }

  return {
    confidence: CONFIDENCE_BY_INFORMATION[information],
    information,
    source,
    records: support.evidenceIds.length,
    counterevidence: support.counterevidenceIds?.length ?? 0,
  };
}
