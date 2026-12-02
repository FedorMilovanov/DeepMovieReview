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
        То же содержание в обычном режиме чтения: все опоры сцены и все позиции
        знания, без интерактивного затвора.
      </p>
      {study.beats.map((beat) => (
        <article key={beat.id}>
          <h3>{beat.timecode} · {beat.label}</h3>
          <p>{beat.observation}</p>
          <p className="studyNoScriptDelta">{beat.delta}</p>
          <dl>
            {study.positions.filter((position) => beat.readings[position.id]).map((position) => (
              <div key={position.id}>
                <dt>{position.label} · {EPISTEMIC_LABELS[beat.readings[position.id].status]}</dt>
                <dd>{beat.readings[position.id].text}</dd>
              </div>
            ))}
          </dl>
          {/* РЕД.82: the prose path used to carry the dominant readings only.
              A reader in prose, print or a screen reader then met the claim
              without its strongest objection — a more credulous text than the
              interactive one. The counter and the source limit are part of the
              argument, not a decoration of the stage, so they are served here
              too. Nothing is added to the layout: the disclosure stays closed
              until the reader opens it. */}
          {beat.counter ? (
            <div className="studyNoScriptCounter" data-status={beat.counter.status}>
              <p className="studyNoScriptLabel">Сильнейшее возражение · {EPISTEMIC_LABELS[beat.counter.status]}</p>
              <p>{beat.counter.text}</p>
              {beat.sourceLimit ? (
                <p className="studyNoScriptLimit">
                  <span className="studyNoScriptLabel">Чего источник не устанавливает</span>
                  {beat.sourceLimit}
                </p>
              ) : null}
            </div>
          ) : null}
        </article>
      ))}
      {/* The interactive stage unlocks the synthesis after two positions are
          compared. In prose every position is already laid out for every beat,
          so the comparison has happened by construction and the conclusion is
          served with it — together with what stays open. */}
      <section className="studyNoScriptSynthesis">
        <h3>{study.synthesis.heading}</h3>
        <p>{study.synthesis.text}</p>
        <p><span className="studyNoScriptLabel">Остаётся открытым</span>{study.synthesis.open}</p>
      </section>
      <p><Link href={articleHref}>Читать полную статью →</Link></p>
    </details>
  );
}
