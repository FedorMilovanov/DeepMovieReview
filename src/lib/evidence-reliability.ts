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
  /**
   * `null` when the ledger holds no result to read at all. Unknown is not a
   * weak answer, and a scale that prints «низкая» for «мы не смотрели» is the
   * lie this module exists to remove.
   */
  information: EvidenceInformationLevel | null;
  /**
   * The examined second is approximate: the check covers a nominal grid
   * second whose exact position was never established.
   */
  approximate: boolean;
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
 * not that anybody saw the shot or heard the line.
 *
 * `refused` and `pending` are not the same answer and no longer share a step.
 * A refusal is a result — somebody looked and the thing was not there — so it
 * sits at the bottom of the scale, `3`. `pending` is the absence of a result:
 * the ledger never recorded a check at that second. That is `null`, not `3`.
 *
 * This is the ruling in 7256944353 (question 3), and it is what the type
 * comment in `film-package.ts` has said all along; only this table disagreed.
 * It is not free, contrary to what I reported in 7256535244: `truman-ev-boat`
 * is `pending`, and the published story beat `truman-story-exit` cites it
 * among six records. That beat states no confidence, so no grade moves — but
 * its reading goes from «низкая» to «не записана», which is the true thing.
 */
const INFORMATION_BY_OUTCOME: Record<EvidenceReviewBasis["outcome"], EvidenceInformationLevel | null> = {
  seen: 1,
  subtitle: 2,
  refused: 3,
  pending: null,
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
 *
 * An approximate anchor is a ceiling, not a step (ruling 7256944353, question
 * 2). If the examined second may not be the cited second, the record cannot
 * read better than LOW, however well-signed the check was. Under today's
 * unsigned ledger a ceiling and a step give the same answer — every candidate
 * is already at `2` — so the two readings only part company on the day the
 * ledger starts signing, and the ruling's reason («если секунда может быть не
 * той секундой, тезис не имеет права на MEDIUM») is what picks the ceiling.
 */
export function evidenceReliability(basis?: EvidenceReviewBasis): EvidenceReliability | null {
  if (!basis) return null;
  const source = SOURCE_BY_MATERIAL[basis.material];
  const approximate = basis.windowApproximate === true;
  const recorded = INFORMATION_BY_OUTCOME[basis.outcome];
  if (recorded === null) return { source, information: null, approximate };
  // `unrecorded` has three states, and they are not two:
  //   []          — the ledger recorded who and when; the basis is complete
  //                 (film-package.ts documents an empty list as "complete")
  //   ["reviewer"] — something is missing; it costs one step
  //   undefined   — the ledger did not say. Not the same as "signed".
  //
  // This used to read `basis.unrecorded?.length ? penalty : recorded`, so an
  // absent field earned full confidence: absence of evidence about the check
  // was treated as evidence the check was signed. Every basis built by
  // buildReviewBasis() sets the list explicitly, which is why the fault never
  // surfaced on real data — and would have gone on being invisible while a
  // hand-written or differently-built basis silently scored HIGH.
  const unrecorded = basis.unrecorded;
  const signed = Array.isArray(unrecorded) && unrecorded.length === 0;
  const information = approximate ? 3 : signed ? recorded : UNSIGNED_INFORMATION[recorded];
  return { source, information, approximate };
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
  const information = evidenceReliability(basis)?.information;
  return information ? CONFIDENCE_BY_INFORMATION[information] : null;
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
  /** At least one cited record is anchored approximately. */
  approximate: boolean;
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
 * - a cited id is not in the register, the record it names has no basis, or
 *   its basis records no result at that second (`pending`). An unexamined
 *   record is unknown, not weak, and a scale that quietly reads «we did not
 *   look» as «we looked and it was poor» is the same lie as the one this
 *   module exists to remove. One unknown leg is enough: the grade a claim can
 *   draw is a floor, and the floor of these six records is «не записано».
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
  let approximate = false;
  for (const id of support.evidenceIds) {
    const reliability = evidenceReliability(recordsById.get(id)?.basis);
    if (!reliability || reliability.information === null) return null;
    if (reliability.information > information) information = reliability.information;
    if (SOURCE_DISTANCE[reliability.source] > SOURCE_DISTANCE[source]) source = reliability.source;
    if (reliability.approximate) approximate = true;
  }

  return {
    confidence: CONFIDENCE_BY_INFORMATION[information],
    information,
    source,
    records: support.evidenceIds.length,
    approximate,
    counterevidence: support.counterevidenceIds?.length ?? 0,
  };
}
