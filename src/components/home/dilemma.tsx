"use client";

import { useState } from "react";
import Image from "next/image";
import type { CoverReelEntry } from "@/data/cover-reel";
import type { StudyBookmark } from "@/lib/movie/bookmark";
import { decisionArt } from "@/components/movie/load-people";

const angles = [
  ["Поступок", "Зачем один человек помогает другому?"],
  ["Тайна", "Что вправе знать тот, кто мне доверился?"],
  ["Цена", "Кто ещё заплатит за наш выбор?"],
] as const;

export function Dilemma({ films, onSelect }: {
  films: CoverReelEntry[];
  onSelect: (target: StudyBookmark) => void;
}) {
  const [moment, setMoment] = useState(0);
  const [topic, setTopic] = useState<"loyalty" | "sympathy" | "care">("loyalty");
  const care = topic === "care";
  const routes = films.filter((film) => film.parallel?.dilemma);
  if (!routes.length) return null;
  return (
    <section className="dilemma" id="loyalty" data-beat={moment} aria-labelledby="loyalty-title" tabIndex={-1}>
      <div className="atlasTopics">
        <p>Вопросы к фильмам</p>
        <div role="group" aria-label="Выберите тему">
          <button type="button" aria-pressed={topic === "loyalty"} onClick={() => setTopic("loyalty")}>Верность</button>
          <button type="button" aria-pressed={topic === "sympathy"} onClick={() => setTopic("sympathy")}>Сочувствие</button>
          <button type="button" aria-pressed={care} onClick={() => setTopic("care")}>Забота</button>
        </div>
      </div>
      <div className="dilemmaIntro">
        <h2 id="loyalty-title" aria-live="polite">{care
          ? <>Когда пора <em>отпустить?</em></>
          : topic === "sympathy"
          ? <>Что меняет <em>одна деталь?</em></>
          : <>Когда верность становится <em>соучастием?</em></>}</h2>
      </div>
      {care ? (
        <p className="atlasLead">{routes.length > 1
          ? "Два финала и один вопрос. Когда отпустить человека значит уважать его выбор, а когда — оставить другого без защиты?"
          : "Как отличить заботу о человеке от желания решать за него?"}</p>
      ) : topic === "sympathy" ? (
        <p className="atlasLead">Выберите историю. В середине появится ещё одна деталь. Посмотрите, изменится ли ваш первый ответ.</p>
      ) : <div className="dilemmaPick">
        <div role="group" aria-label="С чего начать исследование">
          {angles.map(([label], i) => (
            <button type="button" key={label} aria-pressed={i === moment} onClick={() => setMoment(i)}>
              {label}
            </button>
          ))}
        </div>
        <p aria-live="polite">{angles[moment][1]}</p>
      </div>}
      <div className="dilemmaCases">
        {routes.map(({ slug, title, parallel }) => (
          <div className="caseEntry" key={slug}>
            <span className="caseArt">
              {parallel && <Image unoptimized
                src={topic === "loyalty" ? parallel.loyaltyArt[moment] : decisionArt(parallel[topic].image)}
                alt="" width="828" height="465" />}
            </span>
            <button type="button" className="caseEpisode" onClick={() => onSelect(care
              ? { slug, key: "power", moment: 0, side: 0 }
              : topic === "sympathy"
              ? { slug, reconsider: true } : { slug, key: "friend", moment, side: 0 })}>
              <span className="caseStory">
                <strong>{title}{parallel?.provisional && <small>Черновик</small>}</strong>
                <span>{topic !== "loyalty" ? parallel?.[topic].prompt : parallel?.dilemma[moment]}</span>
                <b>{care ? "К выбору героев" : topic === "sympathy" ? "Составить своё мнение" : "К эпизоду"} <span aria-hidden="true">↗</span></b>
              </span>
            </button>
            {topic === "loyalty" && (
              <button type="button" className="caseProfiles" aria-label={"Мотивы героев · " + title}
                onClick={() => onSelect({ slug, person: "first" })}>
                Мотивы героев <span aria-hidden="true">↗</span>
              </button>
            )}
          </div>
        ))}
      </div>
      <p className="caseWarning">{care
        ? "Разбор раскрывает финал выбранного фильма. Перед входом можно выбрать чтение без спойлеров."
        : topic === "sympathy"
        ? "Ответы остаются только в открытом окне. Иллюстрации созданы для разбора."
        : "В каждом разборе три эпизода. Перед раскрытием сюжета можно выбрать чтение без спойлеров."}</p>
    </section>
  );
}
