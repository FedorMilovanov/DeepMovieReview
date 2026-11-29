import { EvidenceBasisLine } from "@/components/evidence-basis";
import { LENS_LABELS } from "@/lib/content";
import type { EvidenceRecord } from "@/lib/film-package";
import type { HomepageViewModel } from "@/lib/homepage-projection";
import { formatTimecode } from "@/lib/timecode";
import styles from "./scene-investigation.module.css";

type SceneInvestigationProps = {
  example: NonNullable<HomepageViewModel["sceneExample"]>;
  evidence: EvidenceRecord[];
};

/** Native radio lenses: the investigation remains usable before hydration. */
export function SceneInvestigation({ example, evidence }: SceneInvestigationProps) {
  const prefix = `inquiry-${example.sceneId}`;
  return (
    <section className={`sectionShell sectionRule ${styles.section}`} id="film-inquiry" aria-labelledby="film-inquiry-title">
      <div className={styles.heading}>
        <div>
          <div className="sectionIndex">Первое исследование / Шесть линз</div>
          <h2 id="film-inquiry-title">Один эпизод.<br /><span>Шесть способов увидеть.</span></h2>
        </div>
        <p>Начните с детали, а не с вердикта. Меняйте линзу, сопоставляйте прочтение с опорой — и замечайте, где заканчивается наблюдение.</p>
      </div>
      <div className={styles.workbench}>
        <div className={styles.material}>
          <div className={styles.materialHead}><span>Материал исследования</span><span>01 / Сцена</span></div>
          {example.still ? (
            <figure className={styles.figure}>
              <picture>
                <source type="image/avif" srcSet={example.still.avifSrc} />
                {/* Registered film quotations retain their source dimensions and gate. */}
                <img src={example.still.src} width={example.still.width} height={example.still.height} alt={example.still.alt} loading="lazy" decoding="async" />
              </picture>
              <figcaption>
                <strong>{example.still.caption}</strong>
                {example.still.samplingKind === "grid" ? (
                  <span>Номинальная отметка сетки {formatTimecode(example.still.sampleTimeSeconds)} · шаг {example.still.samplingIntervalSeconds} с. Не точный PTS кадра.</span>
                ) : example.still.samplingKind === "clip" ? (
                  <span>Кадр отдельного фрагмента · приблизительно {formatTimecode(example.still.sampleTimeSeconds)}; точный PTS не проверен.</span>
                ) : <span>Выборка исходника около {formatTimecode(example.still.sampleTimeSeconds)}; точный PTS не удостоверен.</span>}
                <span>{example.still.credit}</span>
              </figcaption>
            </figure>
          ) : <div className={styles.noImage}><span aria-hidden="true">[ + ]</span><p>Исследование доступно без изображения. Наблюдения и их основания — ниже.</p></div>}
          <div className={styles.sceneLabel}><span>Эпизод</span><strong>{example.sceneLabel}</strong></div>
        </div>
        <div className={styles.analysis}>
          <fieldset className={styles.lenses}>
            <legend>Через какую линзу посмотреть?</legend>
            {example.readings.map((reading, index) => (
              <label key={reading.lens}>
                <input type="radio" name={prefix} value={reading.lens} defaultChecked={index === 0} aria-controls={`${prefix}-${reading.lens}`} />
                <span><small aria-hidden="true">0{index + 1}</small>{LENS_LABELS[reading.lens]}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.readings}>
            {example.readings.map((reading) => (
              <div className={styles.reading} data-lens={reading.lens} id={`${prefix}-${reading.lens}`} key={reading.lens}>
                <span className={styles.readingLabel}>Редакционное прочтение / {LENS_LABELS[reading.lens]}</span>
                <p>{reading.text}</p>
                <nav aria-label={`Опоры прочтения: ${LENS_LABELS[reading.lens]}`}>
                  {reading.evidence.map((record) => <a key={record.id} href={`#${prefix}-proof-${record.id}`}>{record.label} <span aria-hidden="true">↘</span></a>)}
                  {reading.counterevidence.map((record) => <a key={record.id} href={`#${prefix}-proof-${record.id}`}>Контропора: {record.label} ↘</a>)}
                </nav>
              </div>
            ))}
          </div>
          <div className={styles.challenge}><span>Вопрос к вашей версии</span><p>Какой вывод нельзя сделать из этого материала? Что ещё нужно увидеть или услышать, чтобы проверить вашу догадку?</p></div>
        </div>
      </div>
      <details className={styles.proofs}>
        <summary>Открыть основания прочтений <span>Наблюдения и пределы проверки ↓</span></summary>
        <div className={styles.proofGrid}>
          {evidence.map((record) => (
            <article id={`${prefix}-proof-${record.id}`} key={record.id} tabIndex={-1}>
              <span className={styles.readingLabel}>Наблюдение / {record.timestampSeconds === undefined ? "без отметки" : formatTimecode(record.timestampSeconds)}</span>
              <h3>{record.label}</h3>
              <p>{record.observation}</p>
              <EvidenceBasisLine basis={record.basis} />
              <a href={`#evidence-${record.id}`}>Запись в полном реестре →</a>
            </article>
          ))}
        </div>
      </details>
      <p className={styles.endnote}>Не тест на правильный ответ. Одно наблюдение допускает несколько вопросов — но не любой вывод.</p>
    </section>
  );
}
