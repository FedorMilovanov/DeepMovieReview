"use client";

import Link from "next/link";
import { ScriptureText } from "@/components/scripture-text";
import type { FilmSessionProjection } from "@/lib/film-session";
import { canRevealSpoiler, withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";
import styles from "./session.module.css";
import { stepChoiceIndex } from "./step-choice";

const levelNames: Record<SpoilerLevel, string> = {
  NONE: "без спойлеров",
  MINOR: "ранние повороты",
  MAJOR: "середина фильма",
  ENDING: "финал",
  FULL: "весь фильм",
};

export function SessionThreshold({
  threshold,
  spoilerLevel,
  filmSlug,
  sectionLevels,
  selected,
  onSelect,
}: {
  threshold: FilmSessionProjection["threshold"];
  spoilerLevel: FilmSessionProjection["spoilerLevel"];
  filmSlug: string;
  sectionLevels: Record<string, SpoilerLevel>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const active = threshold.questions.find((question) => question.id === selected);

  return (
    <section className={styles.movement} id="threshold" aria-labelledby="session-threshold-title">
      <header className={styles.movementHead}>
        <p className={styles.eyebrow}>{threshold.eyebrow}</p>
        <h2 id="session-threshold-title">{threshold.title}</h2>
        <p className={styles.movementIntro}>{threshold.intro}</p>
      </header>

      {/* One answer out of three: a radio group, not three toggles, so a screen
          reader hears "1 of 3" and the arrow keys move the choice. */}
      <div
        className={styles.questionList}
        role="radiogroup"
        aria-label="Три вопроса фильма"
        onKeyDown={(event) => {
          const current = threshold.questions.findIndex((question) => question.id === selected);
          const index = stepChoiceIndex(threshold.questions.length, current, event.key);
          if (index < 0) return;
          event.preventDefault();
          const next = threshold.questions[index];
          if (next) onSelect(next.id);
        }}
      >
        {threshold.questions.map((question, index) => (
          <button
            key={question.id}
            type="button"
            role="radio"
            className={styles.questionRow}
            aria-checked={selected === question.id}
            tabIndex={selected === question.id || (selected === null && index === 0) ? 0 : -1}
            onClick={() => onSelect(question.id)}
          >
            <span className={styles.questionNumber} aria-hidden="true">
              0{index + 1}
            </span>
            <span className={styles.questionCopy}>
              <strong>{question.title}</strong>
              <span>{question.question}</span>
            </span>
          </button>
        ))}
      </div>

      {active ? (
        <article className={styles.thresholdAnswer} aria-live="polite">
          <h3>{active.title}</h3>
          <p className={styles.thresholdQuestion}>{active.question}</p>
          <p>
            <span className={styles.readoutLabel}>Аргумент</span>
            {active.argument}
          </p>
          <p>
            <span className={styles.readoutLabel}>Сильнейшее возражение</span>
            {active.objection}
          </p>
          <p>
            <span className={styles.readoutLabel}>Что этим не устанавливается</span>
            {active.uncertainty}
          </p>
          {active.aside ? (
            <aside className={styles.aside}>
              <strong>{active.aside.label}</strong>
              <p><ScriptureText text={active.aside.text} references={active.aside.scriptureRefs} /></p>
            </aside>
          ) : null}
          <dl className={styles.evidenceRecords}>
            {active.evidence.map((record) => (
              <div key={record.id}>
                <dt>{record.label}</dt>
                <dd>{record.observation}</dd>
              </div>
            ))}
          </dl>
          {(() => {
            const required = sectionLevels[active.articleAnchor];
            const raised = required ? !canRevealSpoiler(spoilerLevel, required) : false;
            const href = withSpoilerQuery(
              `/films/${filmSlug}#${active.articleAnchor}`,
              raised && required ? required : spoilerLevel,
            );
            return (
              <>
                <Link className={styles.textLink} href={href}>
                  {raised && required
                    ? `${active.articleAnchorLabel} — открыть «${levelNames[required]}» →`
                    : `${active.articleAnchorLabel} →`}
                </Link>
                {raised && required ? (
                  <p className={styles.thresholdClosing}>
                    Эта глава закрыта на вашем уровне. Ссылка поднимает его до «{levelNames[required]}» —
                    это видимый выбор, а не переход в пустоту.
                  </p>
                ) : null}
              </>
            );
          })()}
        </article>
      ) : null}

      <p className={styles.thresholdClosing}>{threshold.closing}</p>
    </section>
  );
}
