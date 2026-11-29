import { claimReliability } from "@/lib/evidence-reliability";
import type { ClaimSupport, Confidence, EvidenceReviewBasis } from "@/lib/film-package";
import { confidenceLabels } from "@/lib/presentation-labels";

/**
 * What the ledger gives for a claim, printed where the claim is read.
 *
 * The audit has been able to say «эти 44 тезиса заявляют больше, чем несут их
 * записи» since `18a2eea`, but it said it in a report nobody reading the film
 * ever opens. A gap visible only in an appendix does not exist for the reader:
 * he reads the thesis, not the register (ruling 7256944353, question 1). So
 * the derived reading goes next to the stated one — beside it, never instead
 * of it. Replacing the stored value would be a change of editorial policy
 * disguised as data cleanup, and nothing here rewrites anything.
 *
 * Three things it can say, all in the same neutral type, with no colour and no
 * alarm icon: the records read lower than the claim states, the records agree,
 * or the ledger recorded no check behind this claim at all. The last one is an
 * address, not a punishment — it says where to look, not that somebody lied.
 *
 * Spoiler policy is deliberately not consulted. The grade describes the check,
 * not the plot: «проверки дают: низкая» reveals nothing a hidden record could
 * leak, and a reading that changed with the reader's level would be a second
 * number to keep honest.
 */
export function ClaimLedgerNote({
  stated,
  support,
  evidenceById,
}: {
  stated: Confidence;
  support?: ClaimSupport;
  evidenceById?: ReadonlyMap<string, { basis?: EvidenceReviewBasis }>;
}) {
  // A claim that cites nothing is not measured against the register, and a
  // renderer without the register is not entitled to guess.
  if (!support?.evidenceIds.length || !evidenceById) return null;

  const reading = claimReliability(support, evidenceById);
  const derived = reading?.confidence ?? null;

  return (
    <span className="claimLedger" data-derived={derived ?? "unrecorded"}>
      {" · "}
      {derived === null
        ? "проверка не записана"
        : derived === stated
          ? "проверки это подтверждают"
          : `проверки дают: ${confidenceLabels[derived]}`}
      {reading?.approximate ? " · момент указан приблизительно, не отдельным кадром" : ""}
    </span>
  );
}
