"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import {
  EPISTEMIC_LABELS,
  isStudySynthesisUnlocked,
  type ProjectedSceneStudy,
  type ProjectedStudyBeat,
} from "@/lib/scene-study";
import { withSpoilerQuery } from "@/lib/spoilers";
import { accessibleImageAlt } from "@/lib/presentation-labels";

/**
 * DOUBLE EXPOSURE — one verified scene read from several knowledge positions.
 *
 * The reader moves a "knowledge shutter" across the same timecoded beats and
 * watches the scene change meaning: what the hero can know, what the viewer
 * already knows, what the control room knows, and what stays unverified for
 * everyone. The interaction is an instrument for seeing the structure of
 * knowledge, not a quiz: there is no correct answer to pick, only a divergence
 * to notice. The discovery unlocks when the divergence beat has been read from
 * at least two positions.
 *
 * Meaningful content stays in the semantic DOM; the light sweep and cross-fade
 * are progressive enhancement and are dropped under reduced motion.
 */

function PositionLamps({ count, active, visited }: { count: number; active: number; visited: boolean[] }) {
  return (
    <span className="studyLamps" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <i key={index} data-lamp={index} data-on={visited[index]} data-active={index === active} />
      ))}
    </span>
  );
}

function StageImage({ beat, study }: { beat: ProjectedStudyBeat; study: ProjectedSceneStudy }) {
  if (beat.still) {
    return (
      <picture>
        <source type="image/avif" srcSet={beat.still.avifSrc} />
        <img src={beat.still.src} width={beat.still.width} height={beat.still.height} alt={beat.still.alt} decoding="async" />
      </picture>
    );
  }
  if (study.illustration) {
    const view = study.illustration;
    return (
      <picture>
        {view.sources.map((source) => <source key={source.type} type={source.type} srcSet={source.srcSet} />)}
        <img src={view.src} srcSet={view.srcSet} sizes={view.sizes} width={view.width} height={view.height} alt={accessibleImageAlt(view.alt)} decoding="async" />
      </picture>
    );
  }
  return null;
}

export function SceneStudy({ study }: { study: ProjectedSceneStudy }) {
  const { reducedMotion } = useExperienceQuality();
  const [beatId, setBeatId] = useState(study.beats[0].id);
  const [positionIndex, setPositionIndex] = useState(0);
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set([`${study.beats[0].id}:${study.positions[0].id}`]));

  const beat = study.beats.find((item) => item.id === beatId) ?? study.beats[0];
  const position = study.positions[positionIndex];
  const reading = beat.readings[position.id];
  const unlocked = useMemo(() => isStudySynthesisUnlocked(study, visited), [study, visited]);
  const totalLinks = study.beats.length * study.positions.length;
  const visitedCount = visited.size;

  function markVisited(nextBeatId: string, nextPositionIndex: number) {
    const key = `${nextBeatId}:${study.positions[nextPositionIndex].id}`;
    setVisited((previous) => {
      if (previous.has(key)) return previous;
      const next = new Set(previous);
      next.add(key);
      return next;
    });
  }

  function selectBeat(nextBeatId: string) {
    setBeatId(nextBeatId);
    markVisited(nextBeatId, positionIndex);
  }

  function selectPosition(nextIndex: number) {
    setPositionIndex(nextIndex);
    markVisited(beatId, nextIndex);
  }

  // Return links carry the reader's own level. The study's gate decided whether
  // this page exists at all, so by here the reader is at or above it; repeating
  // `minimumSpoilerLevel` in a way back would demote a FULL reader to MAJOR and
  // make the article re-hide chapters they had already opened.
  // Return to the paragraph the study was offered after, not to the top of the
  // article. The anchor is validated against the same article at projection
  // time, so it cannot be a dead link.
  const articleBase = withSpoilerQuery(study.articleHref, study.readerLevel)
    + (study.articleAnchorBlockId ? `#${study.articleAnchorBlockId}` : "");
  const evidenceHref = `${withSpoilerQuery(study.evidenceHrefBase, study.readerLevel)}#evidence-${beat.evidenceId}`;
  const stageIsStill = Boolean(beat.still);

  return (
    <section className="studyShell" data-position={positionIndex} data-motion={reducedMotion ? "off" : "on"} aria-labelledby="study-title">
      <header className="studyHeader">
        <div className="studyEyebrow">
          <span lang="en">SCENE STUDY</span> / Исследование сцены · {study.sceneLabel}
        </div>
        <h1 id="study-title">{study.title}</h1>
        <p className="studyStandfirst">{study.standfirst}</p>
        <div className="studyMeta">
          <span>Сцена {study.sceneStart}{study.sceneEnd ? ` – ${study.sceneEnd}` : ""}</span>
          <span>Двойная экспозиция · {study.positions.length} позиции знания</span>
          <Link href={articleBase}>Читать главу в статье →</Link>
        </div>
      </header>

      <div className="studyBench">
        <div className="studyStageColumn">
          <figure className="studyStage" data-kind={stageIsStill ? "still" : "illustration"}>
            <div className="studyPorthole">
              <div className="studyPortholeRing" aria-hidden="true" />
              <div className="studyPortholeGlass">
                <div className="studyStageMedia" key={`${beat.id}-${positionIndex}`}>
                  <StageImage beat={beat} study={study} />
                </div>
                <div className="studyLightSweep" aria-hidden="true" />
                <div className="studyPortholeCaustics" aria-hidden="true" />
              </div>
            </div>
            <figcaption className="studyStageCaption">
              {stageIsStill && beat.still ? (
                <>
                  <span>Кадр фильма · {beat.still.caption}</span>
                  <small>{beat.still.credit} Отметка {beat.still.samplingKind === "grid" ? "сетки" : "выборки"} приблизительна.</small>
                </>
              ) : (
                <>
                  <span>Авторская иллюстрация · не кадр фильма</span>
                  <small>Рисунок сопровождает сцену; таймкод ниже относится к канонической опоре.</small>
                </>
              )}
            </figcaption>
          </figure>

          <div className="studyShutter" role="group" aria-label="Позиция знания">
            <p className="studyShutterLabel">Чьими глазами смотрим?</p>
            <div className="studyShutterControls">
              {study.positions.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="studyPosition"
                  data-lamp={index}
                  aria-pressed={index === positionIndex}
                  onClick={() => selectPosition(index)}
                >
                  <span className="studyPositionDot" data-lamp={index} aria-hidden="true" />
                  <span className="studyPositionCopy">
                    <strong>{item.label}</strong>
                    <small>{item.role}</small>
                  </span>
                </button>
              ))}
            </div>
            <p className="studyPositionQuestion">{position.question}</p>
            {study.analystFrame ? (
              <p className="studyAnalystFrame"><span className="studyAnalystFrameLabel">Рамка исследователя</span>{study.analystFrame}</p>
            ) : null}
          </div>
        </div>

        <div className="studyReadoutColumn">
          <div className="studyReadout">
            {/* One atomic live region for the whole statement: switching a beat
                must announce which second is cited, whether its binding is
                approximate and whether the check was recorded — not only the
                prose. A reader who cannot see the ≈ would otherwise hear a new
                reading with no idea that its support changed precision. */}
            <div className="studyReadoutLive" aria-live="polite" aria-atomic="true">
            <div className="studyReadoutHead">
              <span className="studyTimecode" data-approximate={beat.timecodeApproximate || undefined}>
                {beat.timecodeApproximate ? <span className="studyTimecodeApprox" aria-hidden="true">≈ </span> : null}
                {beat.timecode}
                {beat.timecodeApproximate ? (
                  <span className="studyTimecodeNote">привязка приблизительная: смещение из манифеста фрагмента, мастер не пересчитан</span>
                ) : null}
              </span>
              <h2 className="studyBeatLabel">{beat.label}</h2>
              <span className="studyStatus" data-status={reading.status}>{EPISTEMIC_LABELS[reading.status]}</span>
            </div>
            {/* MAX1 ruling on the evidence ledger: an unverified support is an
                address, not a punishment. The line stands beside the claim in
                neutral ink — no alarm colour, no icon — and never waits inside
                the closed basis disclosure for a reader who may not open it. */}
            {beat.verificationState !== "recorded" ? (
              <p className="studyVerification" data-state={beat.verificationState}>
                {beat.verificationState === "pending"
                  ? "На этом таймкоде проверка не записана: основу несёт составная запись."
                  : "Проверка не записана в журнале."}
              </p>
            ) : null}
            <div className="studyReading">
              <p className="studyReadingPosition">{position.label} · {position.role}</p>
              <p className="studyReadingText">{reading.text}</p>
            </div>
            </div>
            <p className="studyDelta"><span aria-hidden="true">⇄</span> {beat.delta}</p>
            {beat.counter ? (
              <div className="studyCounter" data-status={beat.counter.status}>
                <p className="studyCounterLabel">Сильнейшее возражение · {EPISTEMIC_LABELS[beat.counter.status]}</p>
                <p className="studyCounterText">{beat.counter.text}</p>
                {beat.sourceLimit ? (
                  <p className="studySourceLimit"><span className="studySourceLimitLabel">Чего источник не устанавливает</span>{beat.sourceLimit}</p>
                ) : null}
              </div>
            ) : null}
            <details className="studyBasis">
              <summary>Что установлено и на каком материале</summary>
              <p className="studyObservation">{beat.observation}</p>
              {beat.basis ? <EvidenceBasisLine basis={beat.basis} /> : <small>Материал проверки не записан.</small>}
              <div className="studyLinks">
                {beat.articleBlockId ? <Link href={`${articleBase}#${beat.articleBlockId}`}>Абзац в статье →</Link> : null}
                <Link href={evidenceHref}>Опора в реестре · {beat.timecode} →</Link>
              </div>
            </details>
          </div>

          <div className="studyCoverage" aria-live="polite">
            <span className="studyCoverageLabel">Карта знания</span>
            <span className="studyCoverageValue">{visitedCount} из {totalLinks} связок «момент × позиция»</span>
            <span className="studyCoverageBar" aria-hidden="true"><i style={{ width: `${Math.round((visitedCount / totalLinks) * 100)}%` }} /></span>
          </div>
        </div>
      </div>

      <nav className="studyTimeline" aria-label="Моменты сцены">
        <p className="studyTimelineLabel">Фильм-полоса · выберите момент</p>
        <ol className="studyStrip">
          {study.beats.map((item) => {
            const active = item.id === beatId;
            const visitedLamps = study.positions.map((pos) => visited.has(`${item.id}:${pos.id}`));
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="studyBeat"
                  data-divergence={item.id === study.divergenceBeatId}
                  data-decisive={item.id === study.decisiveBeatId}
                  aria-current={active ? "true" : undefined}
                  onClick={() => selectBeat(item.id)}
                >
                  <span className="studyBeatTime">{item.timecode}</span>
                  <span className="studyBeatName">{item.label}</span>
                  <PositionLamps count={study.positions.length} active={positionIndex} visited={visitedLamps} />
                  {item.id === study.divergenceBeatId ? <span className="studyBeatMark">точка разрыва</span> : null}
                  {item.id === study.decisiveBeatId ? <span className="studyBeatMark" data-kind="decisive">решающий жест</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="studySynthesis" data-unlocked={unlocked} aria-labelledby="study-synthesis-title">
        {/* The live region is always mounted so the unlock is announced once,
            not read as a static label. Sighted readers see the panel itself. */}
        <p className="visuallyHidden" role="status">{unlocked ? "Открытие собрано: одна сцена — два фильма. Синтез доступен ниже." : ""}</p>
        {unlocked ? (
          <>
            <div className="studyEyebrow">Открытие · двойная экспозиция</div>
            <h2 id="study-synthesis-title">{study.synthesis.heading}</h2>
            <p className="studySynthesisText">{study.synthesis.text}</p>
            <p className="studySynthesisOpen"><span className="studyOpenLabel">Остаётся открытым</span>{study.synthesis.open}</p>
            <div className="studySynthesisLinks">
              <Link className="studyPrimary" href={`${articleBase}#${study.synthesis.articleSectionId}`}>Читать главу целиком →</Link>
              <Link className="studySecondary" href={evidenceHref}>Проверить опоры сцены →</Link>
            </div>
          </>
        ) : (
          <>
            <div className="studyEyebrow">Соберите открытие</div>
            <h2 id="study-synthesis-title">Одна сцена — два фильма</h2>
            <p className="studySynthesisHint">
              Дойдите до момента «{study.beats.find((item) => item.id === study.divergenceBeatId)?.label}» и прочтите его хотя бы из двух позиций.
              Когда одни и те же слова станут разным фильмом, открытие соберётся само.
            </p>
          </>
        )}
      </section>

      <footer className="studyFoot">
        <span>Исследование опирается на канонические опоры залоченного издания. Интерпретации отмечены статусом и не выдают вывод за факт.</span>
        <span>Depiction ≠ Endorsement · Explanation ≠ Justification · Representation ≠ Prescription</span>
      </footer>
    </section>
  );
}
