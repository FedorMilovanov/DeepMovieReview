"use client";

import type { FilmSessionProjection, SessionWitnessId, SessionZoneId } from "@/lib/film-session";
import styles from "./session.module.css";
import { stepChoiceIndex } from "./step-choice";

function formatTime(seconds: number) {
  const values = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), Math.floor(seconds % 60)];
  return values.map((value) => String(value).padStart(2, "0")).join(":");
}

function FieldsDiagram() {
  const label = "Схема полей зрения: Труман видит только город; аудитория шоу видит город как эфир; зритель фильма видит и город, и площадку.";
  const caption = "Зритель фильма может видеть обе области. Аудитория шоу видит город как эфир и не видит площадку. Труман видит только город. Схема — редакционная модель по материалу сеанса, а не разметка кадра.";
  return (
    <>
      <figure className={styles.diagramWide}>
        <svg viewBox="0 0 640 300" role="img" aria-label={label}>
          <rect x="8" y="8" width="624" height="284" fill="none" stroke="#7f7359" strokeWidth="1" />
          <text x="22" y="32" className={styles.diagramLabel}>ЗРИТЕЛЬ ФИЛЬМА — ВЫ</text>
          <rect x="40" y="58" width="288" height="160" fill="none" stroke="#c9b28c" strokeWidth="1" />
          <text x="54" y="80" className={styles.diagramLabel}>СИХЕЙВЕН · МИР ГЕРОЯ</text>
          <rect x="376" y="58" width="218" height="160" fill="none" stroke="#c9b28c" strokeWidth="1" />
          <text x="390" y="80" className={styles.diagramLabel}>ПЛОЩАДКА</text>
          <path d="M356 46v188" stroke="#8f8676" strokeWidth="1" strokeDasharray="4 5" />
          <text x="362" y="54" className={styles.diagramMicro}>ЭФИР</text>
          <circle cx="132" cy="148" r="4" fill="#d8c09d" />
          <text x="144" y="152" className={styles.diagramMicro}>Труман</text>
          <text x="390" y="122" className={styles.diagramMicro}>кабели</text>
          <text x="390" y="140" className={styles.diagramMicro}>группа</text>
          <text x="184" y="266" textAnchor="middle" className={styles.diagramMicro}>АУДИТОРИЯ ШОУ · ТОЛЬКО ЭФИР</text>
          <text x="485" y="266" textAnchor="middle" className={styles.diagramMicro}>ВИДНО ТОЛЬКО ВАМ</text>
        </svg>
        <figcaption>{caption}</figcaption>
      </figure>
      <figure className={styles.diagramNarrow}>
        <p className={styles.diagramNarrowCaption}>Зритель фильма — вы</p>
        <div className={styles.diagramNarrowField}>
          <p className={styles.diagramNarrowLabel}>Сихейвен · мир героя</p>
          <p className={styles.diagramNarrowItem}><span aria-hidden="true">●</span> Труман</p>
          <p className={styles.diagramNarrowNote}>Аудитория шоу видит только это: город как эфир.</p>
        </div>
        <div className={styles.diagramNarrowField}>
          <p className={styles.diagramNarrowLabel}>Площадка</p>
          <p className={styles.diagramNarrowItem}>кабели · группа · свет</p>
          <p className={styles.diagramNarrowNote}>Видно только вам: Труман и аудитория этого не видят.</p>
        </div>
        <figcaption>{caption}</figcaption>
      </figure>
    </>
  );
}

export function SessionVantage({
  vantage,
  zones,
  onAssign,
  onClear,
}: {
  vantage: FilmSessionProjection["vantage"];
  zones: Partial<Record<SessionWitnessId, SessionZoneId>>;
  onAssign: (witness: SessionWitnessId, zone: SessionZoneId) => void;
  onClear: (witness: SessionWitnessId) => void;
}) {
  const assigned = vantage.witnesses.filter((witness) => zones[witness.id]);
  const complete = assigned.length === vantage.witnesses.length;
  const zoneLabel = (id: SessionZoneId) => vantage.zones.find((zone) => zone.id === id)?.label ?? id;

  return (
    <section className={styles.movement} id="vantage" aria-labelledby="session-vantage-title">
      <header className={styles.movementHead}>
        <p className={styles.eyebrow}>{vantage.eyebrow}</p>
        <h2 id="session-vantage-title">{vantage.title}</h2>
        <p className={styles.movementIntro}>{vantage.intro}</p>
      </header>

      <div className={styles.evidenceRail} role="list" aria-label="Три свидетельства одного события">
        {vantage.plates.map((plate) => (
          <article key={plate.id} className={styles.evidencePlate} data-kind={plate.kind} role="listitem">
            <div className={styles.evidenceVisual}>
              {plate.still ? (
                <picture>
                  <source srcSet={plate.still.avifSrc} type="image/avif" />
                  <img
                    src={plate.still.src}
                    alt={plate.still.alt}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
              ) : (
                <span className={styles.evidenceTime}>{formatTime(plate.timecodeSeconds)}</span>
              )}
            </div>
            <div className={styles.evidenceBody}>
              <p className={styles.evidenceKicker}>
                {plate.kind === "frame" ? "Изображение" : "Запись текста"} · {plate.label}
              </p>
              <p className={styles.evidenceLine}>{plate.registerLine}</p>
              <p className={styles.evidenceNote}>{plate.note}</p>
              <p className={styles.caveat}>{plate.uncertainty}</p>
              <dl className={styles.evidenceRecords}>
                {plate.evidence.map((record) => (
                  <div key={record.id}>
                    <dt>{record.label}</dt>
                    <dd>{record.observation}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </article>
        ))}
      </div>

      <div className={styles.witnessGrid}>
        {vantage.witnesses.map((witness) => {
          const selected = zones[witness.id];
          const supported = witness.zone;
          return (
            <fieldset key={witness.id} className={styles.witness}>
              <legend>
                <span className={styles.witnessName}>{witness.label}</span>
                <span className={styles.witnessQuestion}>{witness.question}</span>
              </legend>
              {/* One zone out of three for this witness: a radio group, so a
                  screen reader hears the position and the arrow keys move it. */}
              <div
                className={styles.zoneRow}
                role="radiogroup"
                aria-label={witness.question}
                onKeyDown={(event) => {
                  const current = vantage.zones.findIndex((zone) => zone.id === selected);
                  const index = stepChoiceIndex(vantage.zones.length, current, event.key);
                  if (index < 0) return;
                  event.preventDefault();
                  const next = vantage.zones[index];
                  if (next) onAssign(witness.id, next.id);
                }}
              >
                {vantage.zones.map((zone, zoneIndex) => (
                  <button
                    key={zone.id}
                    type="button"
                    role="radio"
                    className={styles.zoneButton}
                    aria-checked={selected === zone.id}
                    tabIndex={selected === zone.id || (!selected && zoneIndex === 0) ? 0 : -1}
                    onClick={() => onAssign(witness.id, zone.id)}
                  >
                    <span>{zone.label}</span>
                    <small>{zone.caption}</small>
                  </button>
                ))}
              </div>
              {selected ? (
                <div className={styles.witnessReadout}>
                  <p className={styles.witnessVerdict} data-aligned={selected === supported}>
                    Ваш выбор: {zoneLabel(selected)}. Опора ведёт сюда: {zoneLabel(supported)}.
                  </p>
                  <p>
                    <span className={styles.readoutLabel}>Аргумент</span>
                    {witness.argument}
                  </p>
                  <p>
                    <span className={styles.readoutLabel}>Сильнейшее возражение</span>
                    {witness.objection}
                  </p>
                  <button type="button" className={styles.clearButton} onClick={() => onClear(witness.id)}>
                    Снять выбор
                  </button>
                </div>
              ) : null}
            </fieldset>
          );
        })}
      </div>

      {complete ? (
        <div className={styles.synthesis}>
          <div>
            <h3>Три разных фильма</h3>
            <p>{vantage.synthesis}</p>
            <p className={styles.caveat}>{vantage.caveat}</p>
          </div>
          <FieldsDiagram />
        </div>
      ) : null}
    </section>
  );
}
