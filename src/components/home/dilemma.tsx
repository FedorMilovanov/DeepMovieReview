"use client";

import { useId, useState } from "react";
import Image from "next/image";
import type { CoverReelEntry } from "@/data/cover-reel";
import type { StudyBookmark } from "@/lib/movie/bookmark";
import { decisionArt } from "@/components/movie/load-people";

const angles = [
  ["Поступок", "Зачем один человек помогает другому?"],
  ["Тайна", "Что вправе знать тот, кто мне доверился?"],
  ["Цена", "Кто ещё заплатит за наш выбор?"],
] as const;

// A shared vanishing point. Each plane moves at its own depth with the
// chosen question. The drawing is an editorial illustration, not evidence.
function Crossing({ road }: { road: boolean }) {
  const id = useId();
  const paint = (name: string) => "url(#" + id + name + ")";
  const edge = road ? "#faad6b" : "#b6ebe1";
  return (
    <svg viewBox="0 0 640 330" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id + "sky"} x2="0" y2="1">
          <stop stopColor="#0d1e2d" />
          <stop offset=".46" stopColor="#447b8a" />
          <stop offset="1" stopColor="#ffd79a" />
        </linearGradient>
        <linearGradient id={id + "night"} x2="0" y2="1">
          <stop stopColor="#12132b" />
          <stop offset=".5" stopColor="#72465e" />
          <stop offset="1" stopColor="#ff9455" />
        </linearGradient>
        <linearGradient id={id + "water"} x2="0" y2="1">
          <stop stopColor="#638f94" /><stop offset="1" stopColor="#0c2531" />
        </linearGradient>
        <radialGradient id={id + "glare"}>
          <stop stopColor="#fff8d5" /><stop offset=".07" stopColor="#ffebbc" stopOpacity=".9" />
          <stop offset=".27" stopColor="#ffd688" stopOpacity=".3" />
          <stop offset="1" stopColor="#ffa45d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="640" height="202" fill={road ? paint("night") : paint("sky")} />
      <g className="farPlane">
        <circle cx="388" cy="142" r="115" fill={paint("glare")} />
        <circle cx="388" cy="142" r="38" fill="#ffefc1" />
        <path d="M-50 183L40 133L79 150L124 147L217 179L362 193L505 152L580 126L717 167V207H-50Z"
          fill="#25394b" opacity=".58" />
        <path d="M-50 153Q183 197 299 188T694 147V208H-50Z" fill="#24323e" />
        {road ? Array.from({ length: 28 }, (_, i) => {
          const h = (i * 43) % 35 + (i > 15 && i < 21 ? 42 : 8);
          return (
            <g key={i} transform={"translate(" + (i * 25 - 30) + " " + (199 - h) + ")"}>
              <rect width="21" height={h} fill={i % 3 ? "#1b2032" : "#272636"} />
              <path d="M4 5h12M4 10h7M13 16h4" stroke="#ffd28b" strokeDasharray="2 2" opacity=".78" />
            </g>
          );
        }) : (
          <path d="M190 96q7 -2 12 3q3 -6 11 -7M160 112q5 -2 9 2q2 -4 7 -5M220 118q6 -1 9 2q3 -4 8 -5"
            fill="none" stroke="#142d37" strokeWidth="2" />
        )}
      </g>
      <rect y="197" width="640" height="133" fill={road ? "#201b2b" : paint("water")} />
      {!road && Array.from({ length: 32 }, (_, i) => (
        <path key={i} d={"M" + ((i * 139) % 640) + " " + (199 + i * 4) + "h" + (8 + (i * 57) % 55)}
          stroke="#c6ece3" opacity=".38" />
      ))}
      <g className="closePlane">
        <path d="M-62 355L303 187H337L702 355" fill={road ? "#372936" : "#42575b"} />
        <path d="M10 355L306 188M630 355L334 188" stroke={edge} opacity=".9" strokeWidth="2" />
        <path d="M310 355L319 193M330 355L321 193" stroke={edge} strokeWidth="3"
          strokeDasharray="45 18 28 14 18 11 11 8 7 6 6 4 4 3 2" opacity=".76" />
        {[1, -1].map((dir) => (
          <g key={dir} transform={"translate(320 0) scale(" + dir + " 1)"}>
            <path d="M10 186L405 333V352L10 189Z" fill="#111e2a" />
            <path d="M10 184L405 265L405 272L10 185Z" fill="#111e2a" />
            {[1, .63, .395, .246, .15, .09, .052].map((s, i) => (
              <g transform={"translate(10 184) scale(" + s + ")"} key={i}>
                <path d="M275 105V-144Q275 -155 254 -157H228" fill="none" stroke="#111a24" strokeWidth="6" />
                <rect x="223" y="-159" width="31" height="7" rx="3" fill="#141e29" />
                <rect x="227" y="-153" width="22" height="3" fill="#fff4cc" />
                <circle cx="237" cy="-151" r="42" fill={paint("glare")} />
                <path d="M274 60V108M195 42V78" stroke="#101c29" strokeWidth="7" />
              </g>
            ))}
          </g>
        ))}
        {road && (
          <g transform="translate(434 233)">
            <path fill="#101321" d="M-38 10L-35 -6L-25 -9L-17 -21L13 -21L27 -10L34 -7L36 10Z" />
            <path fill="#a16b61" d="M-21 -10L-15 -18H12L21 -10Z" />
            {[-25, 23].map((x) => (
              <g key={x}>
                <circle cx={x} r="23" fill={paint("glare")} />
                <path d={"M" + (x - 6) + " 0h12"} stroke="#ff754d" strokeWidth="4" />
                <path d={"M" + x + " 5l43 49"} stroke="#ff7655" strokeWidth="7" opacity=".19" />
              </g>
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}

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
        <p><span aria-hidden="true">◈</span> Атлас дилемм</p>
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
              {topic !== "loyalty" && parallel
                ? <Image unoptimized src={decisionArt(parallel[topic].image)} alt="" width="828" height="465" />
                : <Crossing road={parallel?.instrument === "dial"} />}
            </span>
            <button type="button" className="caseEpisode" onClick={() => onSelect(care
              ? { slug, key: "power", moment: 0, side: 0 }
              : topic === "sympathy"
              ? { slug, reconsider: true } : { slug, key: "friend", moment, side: 0 })}>
              <span className="caseStory">
                <strong>{title}{parallel?.provisional && <small>Черновик</small>}</strong>
                <span>{topic !== "loyalty" ? parallel?.[topic].prompt : parallel?.dilemma[moment]}</span>
                <b>{care ? "К выбору героев" : topic === "sympathy" ? "Составить своё мнение" : "К эпизоду 0" + (moment + 1)} <span aria-hidden="true">↗</span></b>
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
