"use client";

import type { CSSProperties } from "react";

import type { FilmSessionProjection } from "@/lib/film-session";
import styles from "./session.module.css";

const registerLabels = {
  world: "мир героя",
  apparatus: "площадка",
  seam: "шов",
} as const;

function formatTime(seconds: number) {
  const values = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), Math.floor(seconds % 60)];
  return values.map((value) => String(value).padStart(2, "0")).join(":");
}

export function SessionPlate({
  plate,
  marked,
  active,
  onToggle,
  onActivate,
}: {
  plate: FilmSessionProjection["plate"];
  marked: string[];
  active: string | null;
  onToggle: (id: string) => void;
  onActivate: (id: string) => void;
}) {
  const markedSet = new Set(marked);
  const total = plate.markers.length;
  const found = plate.markers.filter((marker) => markedSet.has(marker.id)).length;
  const complete = found === total;
  const activeMarker = plate.markers.find((marker) => marker.id === active);

  return (
    <section className={styles.movement} id="plate" aria-labelledby="session-plate-title">
      <header className={styles.movementHead}>
        <p className={styles.eyebrow}>01 / Наблюдение</p>
        <h2 id="session-plate-title">{plate.label}</h2>
      </header>

      <div className={styles.plateGrid}>
        <figure className={styles.plateFigure}>
          <div className={styles.plateFrame} data-empty={!plate.still}>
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
              <div className={styles.plateFallback}>
                <span>{formatTime(plate.timecodeSeconds)}</span>
                <p>
                  Кадр не выдаётся в этой сборке: право на публикацию плёнки проверяется отдельно.
                  Ниже остаётся всё содержание инструмента.
                </p>
              </div>
            )}
            {plate.still ? (
              <>
                {plate.markers.map((marker, index) =>
                  marker.x === undefined || marker.y === undefined ? null : (
                    /* The overlay is the pointer shortcut; the list below is the
                       accessible twin, so screen readers and Tab see one control
                       per record instead of two. */
                    <button
                      key={marker.id}
                      type="button"
                      className={styles.marker}
                      style={
                        {
                          "--marker-x": `${marker.x}%`,
                          "--marker-y": `${marker.y}%`,
                        } as CSSProperties
                      }
                      aria-hidden="true"
                      tabIndex={-1}
                      data-active={active === marker.id}
                      onClick={() => {
                        onActivate(marker.id);
                        onToggle(marker.id);
                      }}
                    >
                      <span aria-hidden="true">{index + 1}</span>
                    </button>
                  ),
                )}
                <div className={styles.plateCode} aria-hidden="true">
                  <span>{formatTime(plate.timecodeSeconds)}</span>
                  <span>FRAME / 01</span>
                </div>
                <span className={styles.plateCorner} aria-hidden="true" />
              </>
            ) : null}
          </div>
          <figcaption className={styles.plateCaption}>
            <span className={styles.captionSource}>{plate.sourceLine}</span>
            <span className={styles.captionCredit}>{plate.credit}</span>
          </figcaption>
        </figure>

        <div className={styles.platePanel}>
          <p className={styles.panelLead}>
            Отметьте на кадре только то, что видно, и записи субтитров в списке. Объяснять пока не
            нужно.
          </p>

          <ol className={styles.markerList}>
            {plate.markers.map((marker, index) => {
              const isMarked = markedSet.has(marker.id);
              return (
                <li key={marker.id} data-marked={isMarked}>
                  <button
                    type="button"
                    className={styles.markerRow}
                    aria-pressed={isMarked}
                    onClick={() => {
                      onActivate(marker.id);
                      onToggle(marker.id);
                    }}
                  >
                    <span className={styles.markerNumber} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className={styles.markerName}>
                      {marker.label}
                      {marker.x === undefined ? (
                        <span className={styles.subtitleHint}> · субтитры</span>
                      ) : null}
                    </span>
                    <span
                      className={styles.registerTag}
                      data-register={marker.x === undefined ? "text" : marker.register}
                    >
                      {marker.x === undefined ? "Субтитры" : registerLabels[marker.register]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <p className={styles.progressLine} aria-live="polite">
            Отмечено {found} из {total}.
          </p>

          <div className={styles.readout} aria-live="polite">
            {activeMarker ? (
              <>
                <h3>{activeMarker.label}</h3>
                <p>{activeMarker.observation}</p>
                <dl className={styles.readoutFields}>
                  <div>
                    <dt>Что позволяет установить</dt>
                    <dd>{activeMarker.establishes}</dd>
                  </div>
                  <div>
                    <dt>Чего не позволяет</dt>
                    <dd>{activeMarker.uncertainty}</dd>
                  </div>
                </dl>
                <ul className={styles.evidenceList}>
                  {activeMarker.evidence.map((record) => (
                    <li key={record.id}>
                      <span className={styles.evidenceLabel}>{record.label}</span>
                      {record.observation}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className={styles.readoutIdle}>
                Выберите предмет на кадре или в списке. У каждого — своя запись и своя граница
                достоверности.
              </p>
            )}
          </div>

          {complete ? (
            <div className={styles.finding}>
              <h3>{plate.findings.title}</h3>
              <p>{plate.findings.text}</p>
              <p className={styles.caveat}>{plate.findings.caveat}</p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
