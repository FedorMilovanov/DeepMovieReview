import Link from "next/link";
import { EPISTEMIC_LABELS, type ProjectedSceneStudy } from "@/lib/scene-study";

/**
 * The reading version of the Double Exposure study.
 *
 * РЕД.70 introduced this as a hydration-gated block: it replaced a <noscript>
 * (invisible to scripts-blocked browsers, which lost 673 words) with a closed
 * native <details> that unmounted once React hydrated. That fixed the content
 * hole but created the N15 class — measured on this tree, the block owned 153px
 * and hydration deleted it, lifting everything below.
 *
 * РЕД.73 / docs/09 §38: transient state must cost no layout. This is not a
 * service notice that can be moved out of the flow — it IS the investigation
 * text. So it stops being transient: the disclosure is served permanently and
 * never unmounts. A text version alongside an interactive stage is a real
 * feature (screen readers, print, readers who prefer prose), not a scripts-only
 * crutch, and it costs no layout because nothing is ever removed.
 *
 * It stays closed by default and sits below the interactive stage, so it does
 * not compete with the instrument; the native disclosure opens without any
 * script, in every mode.
 */
export function StudyReadingFallback({ study, articleHref }: { study: ProjectedSceneStudy; articleHref: string }) {
  return (
    <details className="sectionShell studyNoScript">
      <summary>{study.title} — текстовая версия</summary>
      <p>
        То же содержание в обычном режиме чтения: все опоры сцены и обе позиции
        знания, без интерактивного затвора.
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
