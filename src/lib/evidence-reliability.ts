import type { Confidence, EvidenceReviewBasis } from "./film-package";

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
 * A non-empty `unrecorded` drops the information axis to `3` whatever the
 * outcome says: a result nobody is recorded as having produced, on no recorded
 * date, is not a signed check. The source axis is untouched by it — who filled
 * the ledger in does not move the material closer to or further from the film.
 */
export function evidenceReliability(basis?: EvidenceReviewBasis): EvidenceReliability | null {
  if (!basis) return null;
  return {
    source: SOURCE_BY_MATERIAL[basis.material],
    information: basis.unrecorded?.length ? 3 : INFORMATION_BY_OUTCOME[basis.outcome],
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
 */
export function deriveConfidence(basis?: EvidenceReviewBasis): Confidence | null {
  const reliability = evidenceReliability(basis);
  return reliability ? CONFIDENCE_BY_INFORMATION[reliability.information] : null;
}
