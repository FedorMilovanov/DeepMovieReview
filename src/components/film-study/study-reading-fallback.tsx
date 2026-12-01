"use client";

import Link from "next/link";
import { useHydrated } from "@/lib/use-hydrated";
import { EPISTEMIC_LABELS, type ProjectedSceneStudy } from "@/lib/scene-study";

/**
 * РЕД.70 — the reading-mode fallback for the Double Exposure study (Step 1 of
 * the experience contract). It used to live in <noscript>, which scripts-blocked
 * browsers ignore: the interactive shutter was inert AND the textual version was
 * hidden, leaving 356 words instead of 1029 (VERNIER 7301157253, −673 words).
 *
 * Gate on hydration instead of <noscript>: the server, no-JS and scripts-blocked
 * all render a closed native <details> that opens without any script, so the full
 * investigation stays reachable in every non-hydrated mode. Once React hydrates
 * the interactive study takes over and this compact row unmounts. It sits below
 * the interactive stage and stays closed (a slim summary row), so its removal
 * cannot move a deep-link landing or the first viewport (РЕД.65 / РЕД.68 pattern).
 */
export function StudyReadingFallback({ study, articleHref }: { study: ProjectedSceneStudy; articleHref: string }) {
  const hydrated = useHydrated();
  if (hydrated) return null;
  return (
    <details className="sectionShell studyNoScript">
      <summary>{study.title} — текстовая версия</summary>
      <p>
        Интерактивная двойная экспозиция требует JavaScript. Откройте раздел, чтобы
        прочитать то же содержание в обычном режиме чтения.
      </p>
      {study.beats.map((beat) => (
        <article key={beat.id}>
          <h3>{beat.timecode} · {beat.label}</h3>
          <p>{beat.observation}</p>
          <dl>
            {study.positions.filter((position) => beat.readings[position.id]).map((position) => (
              <div key={position.id}>
                <dt>{position.label} · {EPISTEMIC_LABELS[beat.readings[position.id].status]}</dt>
                <dd>{beat.readings[position.id].text}</dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
      <p><Link href={articleHref}>Читать полную статью →</Link></p>
    </details>
  );
}
