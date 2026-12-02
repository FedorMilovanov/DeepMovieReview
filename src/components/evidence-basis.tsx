import type { EvidenceReviewBasis } from "@/lib/film-package";
import {
  evidenceBasisMaterialLabels,
  evidenceBasisOutcomeLabels,
} from "@/lib/presentation-labels";
import { formatTimecode } from "@/lib/timecode";
import { pluralRu } from "@/lib/plural-ru";

/**
 * What stood behind a claim: the material the check used, what it concluded, and
 * the window it covered.
 *
 * One component, two readers — the film page's evidence map and the article's
 * timelines — so a card and an inline note can never drift into stating the
 * verification differently. A record with no basis says so instead of borrowing
 * the word «проверено».
 */
export function EvidenceBasisLine({ basis }: { basis?: EvidenceReviewBasis }) {
  if (!basis) {
    return (
      <p className="evidenceBasis" data-outcome="missing">
        Основа проверки: в журнале не записана
      </p>
    );
  }

  const window = basis.window
    ? `${formatTimecode(basis.window.from)}–${formatTimecode(basis.window.to)}`
    : undefined;
  // A range is only an envelope; when the cited second is not one of the
  // observations, show the individual nominal times instead of implying a
  // continuous check. Formatting truncates sub-seconds, hence the approximation.
  const nearbyTimes = basis.anchorRelation && basis.anchorRelation !== "listed"
    ? basis.observationTimes?.map((time) => formatTimecode(time)).join(", ")
    : undefined;

  const text = [
    `Основа проверки: ${evidenceBasisMaterialLabels[basis.material]} · ${evidenceBasisOutcomeLabels[basis.outcome]}`,
    basis.material === "subtitle-track" ? "эта основа не проверяет звук и интонацию" : "не непрерывный просмотр",
    nearbyTimes
      ? `отдельные отметки журнала ≈ ${nearbyTimes}`
      : window
        ? `пределы отметок ${basis.windowApproximate ? "≈ " : ""}${window}`
        : undefined,
    basis.anchorRelation === "between" ? "указанный момент между отметками, а не отдельный проверенный кадр" : undefined,
    basis.inheritedFrom ? "общая основа родительской записи, не отдельная проверка" : undefined,
    `${basis.observations} ${pluralRu(basis.observations, "наблюдение", "наблюдения", "наблюдений")}`,
    basis.unrecorded?.length
      ? `не записано: ${basis.unrecorded.map((field) => (field === "reviewer" ? "кто проверял" : "когда")).join(", ")}`
      : undefined,
    basis.note || undefined,
    basis.refusedAncestor ? "исходная формулировка отклонена проверкой и переписана" : undefined,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  return (
    <p
      className="evidenceBasis"
      data-outcome={basis.outcome}
      data-refused-ancestor={basis.refusedAncestor}
    >
      {text}
    </p>
  );
}
