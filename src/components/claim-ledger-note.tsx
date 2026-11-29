import { claimReliability, deriveConfidence } from "@/lib/evidence-reliability";
import type { ClaimSupport, Confidence, EvidenceReviewBasis } from "@/lib/film-package";
import { evidenceUnreadableLabels } from "@/lib/presentation-labels";
import { pluralRu } from "@/lib/plural-ru";

/**
 * What the ledger gives for a claim, printed where the claim is read.
 *
 * Ruling 7256944353 says the reader must see the gap beside the thesis, not
 * inside an appendix he never opens. It also says the article must not carry a
 * grade: «61 абзац с бейджами превращает чтение в приборную панель и учит
 * читателя сканировать по цвету вместо смысла». Both hold here at once, and
 * that is the whole design: the stored confidence word is not printed at all,
 * and in its place stands the one fact a reader can act on — whether the
 * records behind this claim were read, and if not, how many were not.
 *
 * No derived grade either. `claimReliability` can compute one, and the register
 * uses it, but printing «проверки дают: низкая» would rebuild the scale this
 * component exists to remove, one honest number at a time. `deriveConfidence`
 * is still consulted, for the opposite reason: to tell «checked and recorded»
 * apart from «no reading exists», which is a difference in kind, not in degree.
 *
 * Spoiler policy is deliberately not consulted: what is said here describes the
 * check, not the plot.
 */
export function ClaimLedgerNote({
  support,
  evidenceById,
}: {
  /** Kept in the signature so call sites stay explicit; never printed. */
  stated?: Confidence;
  support?: ClaimSupport;
  evidenceById?: ReadonlyMap<string, { basis?: EvidenceReviewBasis }>;
}) {
  // A claim that cites nothing is not measured against the register, and a
  // renderer without the register is not entitled to guess.
  if (!support?.evidenceIds.length || !evidenceById) return null;

  const reading = claimReliability(support, evidenceById);
  if (!reading) return <span className="claimLedger" data-derived="unrecorded">{" · "}{unreadableSentence(support.evidenceIds, evidenceById)}</span>;

  const approximate = reading.approximate
    ? " · момент указан приблизительно, не отдельным кадром"
    : "";
  const counter = reading.counterevidence > 0
    ? ` · ${reading.counterevidence} ${pluralRu(reading.counterevidence, "контрзапись", "контрзаписи", "контрзаписей")}`
    : "";

  return (
    <span className="claimLedger" data-derived="read">
      {" · "}
      {`опоры прочитаны: ${reading.records} ${pluralRu(reading.records, "запись", "записи", "записей")}`}
      {approximate}
      {counter}
    </span>
  );
}

/**
 * Which legs of the support have no reading, and why.
 *
 * `pending` and «no basis at all» are both unknown, and they are not the same
 * unknown: the first says a check happened elsewhere and not at this second,
 * the second says the ledger holds nothing. When the unread legs disagree
 * about which it is, the sentence says only that they are unread.
 *
 * The fraction is the point: a claim with five examined records and one
 * unexamined leg reads «не записана» as a whole, because the floor of a set is
 * its weakest member. Printing that without the fraction would tell the reader
 * nobody looked at anything, which is its own untruth.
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
