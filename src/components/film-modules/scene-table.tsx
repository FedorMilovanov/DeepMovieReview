"use client";

import { Fragment } from "react";
import type { EvidenceRecord, FilmSceneRecord } from "@/lib/film-package";
import type { LensSceneItem } from "@/lib/evidence-lens";
import { useEvidenceLensPayload } from "@/components/telescopic/evidence-lens-provider";
import { LENS_LABELS } from "@/lib/content";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { formatTimecode } from "@/lib/timecode";

type SceneRow = FilmSceneRecord | LensSceneItem;

type FilmSceneTableProps = {
  scenes?: SceneRow[];
  totalSceneCount?: number;
  evidence?: EvidenceRecord[];
  researchDraft: boolean;
  /** The reader's level: scenes above it are not rendered at all. */
  spoilerLevel: SpoilerLevel;
};

/**
 * The recorded scene index, not a claim to an exhaustive scene list or a
 * verified boundary for the whole film. The state column comes from the scene
 * record; evidence counts are computed after the reader's spoiler projection.
 */
export function FilmSceneTable({
  scenes: providedScenes,
  totalSceneCount,
  evidence: providedEvidence,
  researchDraft,
  spoilerLevel,
}: FilmSceneTableProps) {
  const lensPayload = useEvidenceLensPayload();
  const scenes: SceneRow[] = providedScenes ?? lensPayload?.scenes ?? [];
  const evidence = providedEvidence ?? lensPayload?.records ?? [];
  // A scene's short label is a synopsis in three words — «Край неба и дверь» at
  // level NONE ends the film for a reader who asked for no ending. Project first,
  // then say how much was held back, so the table is neither a leak nor a lie.
  const visibleScenes = scenes.filter((scene) => !scene.spoilerLevel || canRevealSpoiler(spoilerLevel, scene.spoilerLevel));
  if (visibleScenes.length === 0) return null;
  const hiddenScenes = (totalSceneCount ?? scenes.length) - visibleScenes.length;

  const evidencePerScene = new Map<string, EvidenceRecord[]>();
  for (const item of evidence) {
    if (!item.sceneId || !canRevealSpoiler(spoilerLevel, item.spoilerLevel)) continue;
    const records = evidencePerScene.get(item.sceneId) ?? [];
    records.push(item);
    evidencePerScene.set(item.sceneId, records);
  }

  const verified = visibleScenes.filter((scene) => scene.verificationState === "VERIFIED").length;
  const ordered = [...visibleScenes].sort(
    (a, b) => a.startTimestampSeconds - b.startTimestampSeconds,
  );
  const sceneReadings = ordered.flatMap((scene) => {
    const readings = (scene.lensReadings ?? []).filter((reading) => !reading.spoilerLevel || canRevealSpoiler(spoilerLevel, reading.spoilerLevel));
    return readings.length ? [{ scene, readings }] : [];
  });

  return (
    <section className="sectionShell sectionRule filmSceneTable" aria-labelledby="film-scene-table-title">
      <div className="sectionIndex">Фильм / Сцены {researchDraft ? "· черновик" : "· статус реестра"}</div>
      <h2 id="film-scene-table-title" tabIndex={-1}>Сцены, таймкоды и опоры.</h2>
      <p className="sectionIntro">
        {verified} из {visibleScenes.length} сцен отмечены проверенными в реестре. Этот статус не означает
        непрерывного просмотра со звуком: у опоры в реестре указан материал проверки или отмечено, что он не записан.
        У названия каждой сцены — опоры, доступные на выбранном уровне; раскройте их, чтобы перейти к записи.
        {hiddenScenes > 0
          ? ` Ещё ${hiddenScenes} сцен скрыто до выбранного уровня спойлеров.`
          : ""}
      </p>
      <p className="microLabel">Название, время и опоры каждой сцены доступны и на узком экране.</p>
      <div className="filmSceneTableWrap" role="region" aria-label="Таблица сцен" tabIndex={0}>
        <table>
          <caption className="visuallyHidden">
            Сцены фильма: начало, название, состояние проверки и число опор
          </caption>
          <thead>
            <tr>
              <th scope="col">Сцена и опоры</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((scene, sceneIndex) => {
              const supports = evidencePerScene.get(scene.id) ?? [];
              return (
                <tr key={scene.id} id={`scene-${scene.id}`} tabIndex={-1}>
                  <th scope="row">
                    <span className="filmSceneName">{scene.shortLabel}</span>
                    <span className="filmSceneMobileMeta">
                      {`Сцена ${String(scene.sequenceIndex).padStart(2, "0")} · ${formatTimecode(scene.startTimestampSeconds)} · ${scene.verificationState === "VERIFIED" ? "проверена" : "черновая"}`}
                    </span>
                    {supports.length ? (
                      <details className="filmSceneSupports">
                        <summary aria-label={`Опоры · ${supports.length} — сцена «${scene.shortLabel}»`}>{`Опоры · ${supports.length}`}</summary>
                        {supports.map((record) => (
                          <Fragment key={record.id}>
                            <a
                              href={`#evidence-${record.id}`}
                              aria-label={sceneIndex <= 1 ? `${record.label} — опора сцены «${scene.shortLabel}»` : undefined}
                            >{`${record.label} →`}</a>
                            {sceneIndex <= 1 ? (
                              <button
                                type="button"
                                className="telescopicLensChip"
                                data-evidence-lens={record.id}
                              >
                                Карточка
                              </button>
                            ) : null}
                          </Fragment>
                        ))}
                      </details>
                    ) : <span className="filmSceneNoSupports">Нет видимых опор</span>}
                    {(() => {
                      const available = sceneReadings.find((item) => item.scene.id === scene.id)?.readings.length ?? 0;
                      return available ? <a className="filmSceneReadingsLink" href={`#scene-lenses-${scene.id}`}>
                        {`${available === 6 ? "Шесть прочтений одной сцены" : `Прочтения одной сцены · ${available}`} →`}
                      </a> : null;
                    })()}
                  </th>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sceneReadings.map(({ scene, readings }, index) => (
        <details className="sceneLensDetails" id={`scene-lenses-${scene.id}`} key={scene.id} tabIndex={-1} open={index === 0 ? true : undefined}>
          <summary>{`${readings.length === 6 ? "Шесть прочтений одной сцены" : `${readings.length} прочтений одной сцены`}: ${scene.shortLabel}`}</summary>
          {index === 0 ? (
            <p>Это разные взгляды на один эпизод, а не отдельные полные разборы фильма. Наблюдения и интерпретации ссылаются на записи этой сцены; пределы проверки указаны у каждой опоры.</p>
          ) : null}
          <ul>
            {readings.map((reading) => (
              <li key={reading.lens}>
                <strong>{LENS_LABELS[reading.lens]}</strong>
                {` — ${reading.text} `}
                {index === 0
                  ? (reading.support?.evidenceIds ?? []).map((id: string) => {
                      const record = (evidencePerScene.get(scene.id) ?? []).find((item) => item.id === id);
                      return record ? <a key={id} href={`#evidence-${id}`}>{`${record.label} →`}</a> : null;
                    })
                  : null}
                {index === 0
                  ? (reading.support?.counterevidenceIds ?? []).map((id: string) => {
                      const record = (evidencePerScene.get(scene.id) ?? []).find((item) => item.id === id);
                      return record ? <a key={id} href={`#evidence-${id}`}>{`Контропора: ${record.label} →`}</a> : null;
                    })
                  : null}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
