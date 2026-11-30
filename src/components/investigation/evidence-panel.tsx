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
}: {
  card: ProjectedEvidenceCard | null;
  dialogRef: RefObject<HTMLDialogElement | null>;
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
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
      className={styles.dialog}
      aria-labelledby="evidence-title"
      onClose={() => returnFocus.current?.focus({ preventScroll: true })}
    >
      <div className={styles.dialogBar}>
        <span>ОПОРА / НЕ ВЕРДИКТ</span>
        <button type="button" onClick={() => dialogRef.current?.close()}>
          Закрыть улику ×
        </button>
      </div>
      {card ? (
        <div className={styles.dialogBody}>
          <p className={styles.eyebrow}>{card.timecode}</p>
          <h2 id="evidence-title">{card.label}</h2>
          <p>{card.observation}</p>
          <EvidenceBasisLine basis={card.basis} />
          <Link href={card.dossierAnchorHref}>Перейти к записи в досье →</Link>
        </div>
      ) : (
        <h2 id="evidence-title">Улика</h2>
      )}
    </dialog>
  );
}
