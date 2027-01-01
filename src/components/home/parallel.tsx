"use client";

import { studyHash } from "@/lib/movie/bookmark";
import Link from "next/link";
import { useState } from "react";
import type { CoverReelEntry } from "@/data/cover-reel";
import { useHydrated } from "@/lib/use-hydrated";

const paths = ["Что мы видим", "Кто что знает", "Где граница"];
const questions = [
  "В какой момент знакомый человек становится своим?",
  "Чью тайну мы уже знаем, пока собеседник о ней даже не догадывается?",
  "Перед кем отвечает тот, кто знает больше?",
];

export function StudyNotes({
  evidence,
  summary,
  provisional,
}: {
  evidence: Pick<NonNullable<CoverReelEntry["parallel"]>, "notes" | "links">;
  summary: string;
  provisional: boolean;
}) {
  return (
    <details>
      <summary>{summary}</summary>
      {provisional && (
        <p>
          Этот разбор пока основан на рецензиях и пересказах. Детали сцен ещё предстоит сверить с фильмом.
        </p>
      )}
      {evidence.notes.map((n) => (
        <p key={n.id}>
          <strong>{n.label}.</strong> {n.text}
        </p>
      ))}
      {evidence.links.some((s) => s.href) && <p>На внешних страницах могут быть спойлеры.</p>}
      {evidence.links.map((s) => (
        <p key={s.id}>
          {s.href ? (
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label} ↗
            </a>
          ) : (
            s.label
          )}
        </p>
      ))}
    </details>
  );
}

export function Parallel({
  films,
  offline,
  onPeople,
  onStory,
}: {
  films: CoverReelEntry[];
  offline: boolean;
  onStory: (film: CoverReelEntry) => void;
  onPeople?: (slug: string) => void;
}) {
  const [step, setStep] = useState(0);
  const interactive = useHydrated();
  const pair = films.filter((f) => f.parallel?.topic === "trust");
  if (!pair.length) return null;
  const comparison = pair
    .map((film) => film.parallel?.comparison)
    .find((entry) => entry && pair.some((other) => other.slug === entry.partner));
  return (
    <section className="parallel" id="parallel" tabIndex={-1} aria-labelledby="parallel-title">
      <p className="observatoryKicker">{pair.length > 1 ? "Параллели между фильмами" : "Вопрос к фильму"}</p>
      <h2 id="parallel-title">
        Как возникает <em>доверие?</em>
      </h2>
      {interactive && (
        <div role="group" aria-label="Ракурс" className="parallelSteps">
          {paths.map((label, i) => (
            <button type="button" key={label} aria-pressed={i === step} onClick={() => setStep(i)}>
              <span aria-hidden="true">0{i + 1}</span> {label}
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite" aria-atomic="true">
        <p className="parallelQuestion">{questions[step]}</p>
        <div className="parallelPair">
          {pair.map(
            film => {
              const { parallel: p, title, slug } = film;
              return p && (
                <article key={slug}>
                  <picture>
                    <img src={p.illustration} loading="lazy" width={1254} height={606} alt="" />
                  </picture>
                  <p className="parallelCredit">
                    {title}
                    {p.provisional && " · Черновик"}
                  </p>
                  <h3>{p.heading}</h3>
                  <p>{p.readings[step]}</p>
                  {!interactive &&
                    paths.slice(1).map((label, i) => (
                      <details key={label}>
                        <summary>{label}</summary>
                        <p>{questions[i + 1]}</p>
                        <p>{p.readings[i + 1]}</p>
                      </details>
                    ))}
                  {interactive && (
                    <a className="pairStory" aria-haspopup="dialog"
                      href={studyHash({ slug, key: "friend", moment: 0, side: 0 })}
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                        event.preventDefault();
                        onStory(film);
                      }}>
                      {p.pairTitle} · История дружбы ↗
                    </a>
                  )}
                  <StudyNotes evidence={p} provisional={p.provisional} summary="На чём основан разбор" />
                  {interactive && onPeople && (
                    <button
                      className="peopleLink"
                      type="button"
                      onClick={() => onPeople(slug)}
                      aria-label={`Герои и выбор в фильме «${title}»`}
                    >
                      Герои и выбор
                    </button>
                  )}
                  {!offline && (
                    <Link prefetch={false} href={p.dive}>
                      К исследованию фильма ↗
                    </Link>
                  )}
                </article>
              );
            },
          )}
        </div>
      </div>
      {step === 2 && comparison && (
        <div className="parallelCoda">
          <h3>{comparison.title}</h3>
          <p>{comparison.judgment}</p>
        </div>
      )}
      <a href="#studio">↑ Вернуться к выбору фильма</a>
    </section>
  );
}
