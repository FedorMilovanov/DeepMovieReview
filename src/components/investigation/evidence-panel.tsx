"use client";

import Link from "next/link";
import type { RefObject } from "react";
import type { ProjectedEvidenceCard } from "@/lib/film-investigation";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import styles from "./investigation.module.css";

export function EvidencePanel({
  card,
  dialogRef,
  returnFocus,
  presentation = "investigation",
  onDismiss,
  onFollowDossier,
}: {
  card: ProjectedEvidenceCard | null;
  dialogRef: RefObject<HTMLDialogElement | null>;
  returnFocus: RefObject<HTMLElement | null>;
  presentation?: "investigation" | "reader";
  onDismiss?: () => void;
  onFollowDossier?: () => void;
}) {
  const reader = presentation === "reader";
  const titleId = reader ? "reader-evidence-title" : "evidence-title";
  return (
    <dialog
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], [tabindex="0"]',
          ),
        );
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      ref={dialogRef}
      className={reader ? `${styles.dialog} ${styles.readerDialog}` : styles.dialog}
      aria-labelledby={titleId}
      data-reader-evidence-dialog={reader ? "" : undefined}
      data-evidence-id={reader ? card?.id : undefined}
      onClose={() => {
        if (dialogRef.current?.open) return;
        returnFocus.current?.focus({ preventScroll: true });
        onDismiss?.();
      }}
    >
      <div className={styles.dialogBar}>
        <span>{reader ? "СЦЕНА / ДОКАЗАТЕЛЬСТВО" : "ОПОРА / НЕ ВЕРДИКТ"}</span>
        <button type="button" onClick={() => dialogRef.current?.close()}>
          {reader ? "Закрыть ×" : "Закрыть улику ×"}
        </button>
      </div>
      {card ? (
        <div className={styles.dialogBody}>
          <p className={styles.eyebrow}>{card.timecode}</p>
          <h2 id={titleId}>{card.label}</h2>
          <p>{card.observation}</p>
          <EvidenceBasisLine basis={card.basis} />
          {reader ? (
            <a href={card.dossierAnchorHref} data-reader-evidence-register
              onClick={(event) => {
                if (!event.defaultPrevented && event.button === 0 &&
                    !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                  onFollowDossier?.();
                }
              }}>
              Открыть полную запись в реестре →
            </a>
          ) : <Link href={card.dossierAnchorHref}>Перейти к записи в досье →</Link>}
        </div>
      ) : (
        <h2 id={titleId}>{reader ? "Доказательство" : "Улика"}</h2>
      )}
    </dialog>
  );
}
