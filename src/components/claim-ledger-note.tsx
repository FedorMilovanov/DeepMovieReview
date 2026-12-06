import { claimReliability, deriveConfidence } from "@/lib/evidence-reliability";
import type { ClaimSupport, Confidence, EvidenceReviewBasis } from "@/lib/film-package";
import { confidenceLabels, evidenceUnreadableLabels } from "@/lib/presentation-labels";
import { pluralRu } from "@/lib/plural-ru";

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
 * A line of its own, in readable type. It was first written inline, inside
 * the uppercase caption that carries the stated grade, which printed the most
 * consequential sentence on the page at 9.9–10.9 px — smaller than the size a
 * neighbouring surface had just rejected for the same ruling (7257071985),
 * and inside a 150 px grid column in the moral ledger. A qualification set in
 * caption type is a qualification the reader is being invited to skip.
 *
 * Three things it can say, all in the same neutral type, with no colour and no
 * alarm icon: the records read lower than the claim states, the records agree,
 * or part of what the claim leans on has no recorded check. The last one is an
 * address, not a punishment — it says where to look, not that somebody lied,
 * and it says *how much* of the support is unread. A claim with five examined
 * records and one unexamined leg reads «не записана» as a whole, because the
 * floor of a set is its weakest member; printing that without the fraction
 * would tell the reader nobody looked at anything, which is its own untruth.
 *
 * The words come from `evidenceUnreadableLabels`, shared with the evidence
 * card, so the same absence is not described in two vocabularies.
 *
 * Spoiler policy is deliberately not consulted. The grade describes the check,
 * not the plot: «проверки дают: низкая» reveals nothing a hidden record could
 * leak, and a reading that changed with the reader's level would be a second
 * number to keep honest.
 *
 * `stated` is optional because not every claim on the site carries a stored
 * grade: a story beat is a sentence with citations and no confidence field,
 * and the catalogue branch already renders this note beside such beats. With
 * nothing to agree with, the note prints the reading itself rather than
 * falling silent or saying only how many records exist — a line that reads
 * the same for a register of frames and a register of second-hand mentions
 * tells the reader how many supports there are, not how strong they are.
 *
 * `claim` names the sentence this reading belongs to when the claim is one cell
 * of a module that holds several (a story beat, a relationship event, a
 * character's profile). Without it the note would sit beside a grid of four
 * similar paragraphs and the reader would have to guess which one it measures —
 * the same defect as leaving it out, one step later. Omitted where the module
 * carries a single claim and the position already identifies it.
 */
export function ClaimLedgerNote({
  stated,
  support,
  evidenceById,
  claim,
}: {
  stated?: Confidence;
  support?: ClaimSupport;
  evidenceById?: ReadonlyMap<string, { basis?: EvidenceReviewBasis }>;
  claim?: string;
}) {
  // A claim that cites nothing is not measured against the register, and a
  // renderer without the register is not entitled to guess.
  if (!support?.evidenceIds.length || !evidenceById) return null;

  const reading = claimReliability(support, evidenceById);
  const derived = reading?.confidence ?? null;

  return (
    <p className="claimLedger" data-derived={derived ?? "unrecorded"}>
      {claim ? <span className="claimLedgerScope">{claim}</span> : null}
      {derived === null
        ? unreadableSentence(support.evidenceIds, evidenceById)
        : stated !== undefined && derived === stated
          ? "проверки это подтверждают"
          : `проверки дают: ${confidenceLabels[derived]}`}
      {reading?.approximate ? " · момент указан приблизительно, не отдельным кадром" : ""}
    </p>
  );
}

/**
 * Which legs of the support have no reading, and why.
 *
 * `pending` and «no basis at all» are both unknown, and they are not the same
 * unknown: the first says a check happened elsewhere and not at this second,
 * the second says the ledger holds nothing. When the unread legs disagree
 * about which it is, the sentence says only that they are unread.
 */
function unreadableSentence(
  evidenceIds: readonly string[],
  evidenceById: ReadonlyMap<string, { basis?: EvidenceReviewBasis }>,
): string {
  const unread = evidenceIds.filter((id) => deriveConfidence(evidenceById.get(id)?.basis) === null);
  const states = new Set<keyof typeof evidenceUnreadableLabels>(
    unread.map((id) => (evidenceById.get(id)?.basis ? "pending" : "unrecorded")),
  );
  const reason = states.size === 1 ? evidenceUnreadableLabels[[...states][0]] : "проверка не записана";
  if (unread.length === evidenceIds.length) return reason;
  return `${reason}: ${unread.length} из ${evidenceIds.length} ${pluralRu(evidenceIds.length, "записи", "записей", "записей")}`;
}
