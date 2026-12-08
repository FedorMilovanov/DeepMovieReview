import type { EvidenceReviewBasis } from "./film-package";

/**
 * A verification ledger entry, as far as the basis derivation needs to see it.
 *
 * Structural on purpose: the article layer must not import one film's ledger.
 * The caller passes whatever its edition recorded, and this module turns it into
 * the small honest summary the reader sees.
 */
export type LedgerEntryLike = {
  status: "VISUAL_CONFIRMED" | "TRANSCRIPT_CONFIRMED" | "PENDING_LOCAL_REVIEW" | "CONTRADICTED";
  frames: { frameTimeSeconds: number }[];
  /**
   * Who performed the check, when the ledger actually records it. Optional
   * because today's ledger records nobody — but a *required* field would be a
   * lie about that data, and an *absent* one would make `unrecorded` a constant
   * that a future ledger with a signature could never clear.
   */
  reviewedBy?: string;
  /** When the check happened, ISO calendar date, when the ledger records it. */
  reviewedAt?: string;
  /** When the observation was dated, when the ledger dates observations. */
  observedAt?: string;
};

const MATERIAL: Record<LedgerEntryLike["status"], EvidenceReviewBasis["material"]> = {
  VISUAL_CONFIRMED: "frames",
  CONTRADICTED: "frames",
  TRANSCRIPT_CONFIRMED: "subtitle-track",
  PENDING_LOCAL_REVIEW: "frames",
};

const OUTCOME: Record<LedgerEntryLike["status"], EvidenceReviewBasis["outcome"]> = {
  VISUAL_CONFIRMED: "seen",
  TRANSCRIPT_CONFIRMED: "subtitle",
  CONTRADICTED: "refused",
  PENDING_LOCAL_REVIEW: "pending",
};

const TIMED = new Set<EvidenceReviewBasis["material"]>(["frames", "clip-frames", "subtitle-track"]);

/** A recorded name or date that is only whitespace is not a record. */
function isBlankText(value: string | undefined): boolean {
  return value === undefined || value.trim() === "";
}

/**
 * Derive the review basis from a ledger entry.
 *
 * The material follows the ledger status, the window spans the first and last
 * observations, and the count is the number of observations. A visual result is
 * pending at a cited second which is not one of those discrete observations.
 * `PENDING_LOCAL_REVIEW` is reported as `pending`, not as `refused`:
 * «not checked yet» and «checked and did not hold» are different answers, and a
 * reader who is told the second when the first is true is being misled.
 */
export function reviewBasis(entry: LedgerEntryLike | undefined, anchorSeconds?: number): EvidenceReviewBasis | undefined {
  if (!entry) return undefined;
  // A ledger mapping may contain inherited keys; only recorded statuses derive a
  // basis. `constructor` and `__proto__` are not ledger results, and indexing a
  // plain object with them returns something that is truthy and meaningless.
  if (typeof entry.status !== "string" || !Object.hasOwn(MATERIAL, entry.status)) {
    throw new Error("Review basis: status must name a recorded ledger result.");
  }
  if (entry.frames.length === 0) return undefined;

  const times = entry.frames
    .map((frame) => frame.frameTimeSeconds)
    .filter((seconds) => Number.isFinite(seconds))
    .sort((a, b) => a - b);
  const material = MATERIAL[entry.status];

  const basis: EvidenceReviewBasis = {
    material,
    observations: entry.frames.length,
    outcome: OUTCOME[entry.status],
  };
  if (TIMED.has(material) && times.length > 0) {
    basis.window = { from: times[0]!, to: times[times.length - 1]! };
  }
  if (material === "frames" && times.length > 0) {
    basis.observationTimes = times;
    if (anchorSeconds !== undefined && Number.isFinite(anchorSeconds)) {
      basis.anchorRelation = times.some((time) => Math.abs(time - anchorSeconds) < 0.000001)
        ? "listed"
        : anchorSeconds > times[0]! && anchorSeconds < times[times.length - 1]!
          ? "between"
          : "outside";
      // An enclosing range is not a continuous check. Preserve the nearby
      // observations, but do not mark the cited second itself as seen.
      if (basis.outcome === "seen" && basis.anchorRelation !== "listed") basis.outcome = "pending";
    }
  }
  // `window` spans the first and last observation; it is not a stretch of film
  // somebody watched continuously, and the UI labels it as the observations it is.
  //
  // `unrecorded` is derived, never assumed. It used to be the constant
  // ["reviewer", "date"], which is correct about today's ledger and a trap for
  // tomorrow's: a ledger that starts recording a signature would keep telling the
  // reader it signs nothing, and no test would notice, because the string was not
  // read from any data. Reading the fields is what lets the notice disappear when
  // — and only when — the record earns it.
  const missing: ("reviewer" | "date")[] = [];
  if (isBlankText(entry.reviewedBy)) missing.push("reviewer");
  if (isBlankText(entry.reviewedAt)) missing.push("date");
  // An empty list is a meaningful value here, not an omission: it says the
  // ledger was read and nothing was missing. Leaving the field undefined would
  // collapse "signed" into "not checked", which is the three-state confusion the
  // reliability layer already had to be taught apart.
  basis.unrecorded = missing;

  // The fields the check just read have to survive the trip. Reading a name to
  // decide the notice, then dropping it, produces a basis that says "signed"
  // while carrying no signature — and every downstream reader (the confidence
  // grade included) then has nothing to inspect. `auditEvidenceBasis` can only
  // catch a malformed signature if the signature reaches it.
  if (!isBlankText(entry.reviewedBy)) basis.reviewedBy = entry.reviewedBy!.trim();
  if (!isBlankText(entry.reviewedAt)) basis.reviewedAt = entry.reviewedAt!.trim();
  if (!isBlankText(entry.observedAt)) basis.observedAt = entry.observedAt!.trim();
  return basis;
}

/**
 * How many records stand behind how many checks.
 *
 * The map lists one card per claim–record link, so the same record can appear
 * under several claims. This tally counts records, not independent checks: split
 * records may share an inherited basis. `unrecorded` is not a silent success.
 */
export type ReviewTally = {
  records: number;
  seen: number;
  subtitle: number;
  refused: number;
  pending: number;
  unrecorded: number;
  /** Records whose original formulation a check refused before it was rewritten. */
  rewritten: number;
  /**
   * Records whose basis exists but names no reviewer or no date.
   *
   * Not a bucket: it crosses the outcome counts above, and a record counted
   * here is also counted as seen, subtitle, refused or pending. The per-record
   * line already says «не записано: кто проверял, когда», but it says it inside
   * a collapsed disclosure, once per record. A reader deciding how much the
   * register is worth should not have to open it 53 times to learn that the
   * ledger signs nothing.
   */
  unsigned: number;
};

export function tallyReviewBasis(records: { basis?: EvidenceReviewBasis }[]): ReviewTally {
  const tally: ReviewTally = {
    records: records.length,
    seen: 0,
    subtitle: 0,
    refused: 0,
    pending: 0,
    unrecorded: 0,
    rewritten: 0,
    unsigned: 0,
  };
  for (const record of records) {
    if (!record.basis) tally.unrecorded += 1;
    else {
      tally[record.basis.outcome] += 1;
      if (record.basis.refusedAncestor) tally.rewritten += 1;
      if (record.basis.unrecorded?.length) tally.unsigned += 1;
    }
  }
  return tally;
}
