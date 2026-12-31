"use client";

import Link from "next/link";
import { useState } from "react";
import type { CoverReelEntry } from "@/data/cover-reel";

const paths = ["Что мы видим", "Кто что знает", "Где граница"];
const questions = [
  "В какой момент знакомый человек становится своим?",
  "Чью тайну мы уже знаем, пока собеседник о ней даже не догадывается?",
  "Перед кем отвечает тот, кто знает больше?",
];

export function Parallel({ films, offline }: { films: CoverReelEntry[]; offline: boolean }) {
  const [step, setStep] = useState(0);
  const pair = films.filter((f) => f.parallel?.topic === "trust");
  if (!pair.length) return null;
  return (
    <section className="parallel" id="parallel" tabIndex={-1} aria-labelledby="parallel-title">
      <p className="observatoryKicker">{pair.length > 1 ? "Параллели между фильмами" : "Вопрос к фильму"}</p>
      <h2 id="parallel-title">
        Как возникает <em>доверие?</em>
      </h2>
      <div role="group" aria-label="Ракурс" className="parallelSteps">
        {paths.map((label, i) => (
          <button type="button" key={label} aria-pressed={i === step} onClick={() => setStep(i)}>
            <span aria-hidden="true">0{i + 1}</span> {label}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className="parallelQuestion">{questions[step]}</p>
        <div className="parallelPair">
          {pair.map(
            ({ parallel: p, title, poster, slug }) =>
              p && (
                <article key={slug}>
                  <picture>
                    <img src={poster} loading="lazy" alt="" />
                  </picture>
                  <p className="parallelCredit">
                    {title}
                    {p.provisional && " · Черновик"}
                  </p>
                  <h3>{p.heading}</h3>
                  <p>{p.readings[step]}</p>
                  <details>
                    <summary>На чём основан разбор</summary>
                    {p.provisional && (
                      <p>Пока опираемся на вторичные источники. Сверка с копией фильма впереди.</p>
                    )}
                    {p.notes.map((n) => (
                      <p key={n.id}>
                        <strong>{n.label}.</strong> {n.text}
                      </p>
                    ))}
                  </details>
                  {!offline && (
                    <Link prefetch={false} href={p.dive}>
                      К исследованию фильма ↗
                    </Link>
                  )}
                </article>
              ),
          )}
        </div>
      </div>
      {step === 2 && pair.length > 1 && (
        <div className="parallelCoda">
          <h3>Чем различаются эти тайны?</h3>
          <p>
            В одном случае от человека скрывают, кто им распоряжается. В другом полицейский скрывает своё имя,
            расследуя преступление. Цель помогает понять поступок. Но остаётся ещё один вопрос. Кто заплатит
            за доверие, которым воспользовались?
          </p>
          <p>
            «Говорите истину каждый ближнему своему» (Еф. 4:25). Павел напоминает верующим, что они члены друг
            другу. Что меняется в нашей оценке, если мы увидим ближнего и в том, чьим доверием рискует герой?
          </p>
        </div>
      )}
      <a href="#studio">↑ Вернуться к выбору фильма</a>
    </section>
  );
}
