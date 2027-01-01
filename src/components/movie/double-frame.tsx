"use client";

import { useState } from "react";
import type { PeopleStudy } from "@/data/movie/people";

type Pair = NonNullable<PeopleStudy["encounters"][number]["pair"]>;

// The two photographs are independent samples. Their evidence markers locate
// events, not exact frame times. Never invent a synchronized reverse shot.
export function DoubleFrame({ pair, side, split, onSplit }: {
  pair: Pair;
  side: number;
  split: number;
  onSplit: (value: number) => void;
}) {
  const [failed, setFailed] = useState(false);
  const photos = !failed && pair.every(t => t.still);
  const line = pair[side - 1]?.line;
  const credits = new Set(pair.map(t => t.still?.credit));
  return (
    <figure className="doubleFrame">
      {photos ? (
        <div className="viewfinder">
          <div className="prints" style={{ gridTemplateColumns: split + "% 1fr" }}>
            {pair.map(({ id, still }, i) => (
              <picture key={id}>
                <img alt={(i === 0 ? split === 0 : split === 100) ? "" : still!.alt} src={still!.src} draggable={false} onError={() => setFailed(true)} />
              </picture>
            ))}
          </div>
          <div className="divider" style={{ left: split + "%" }} aria-hidden="true">
            <span>‹ ›</span>
          </div>
          <input type="range" min="0" max="100" value={split}
            aria-label="Сдвинуть границу между кадрами"
            aria-valuetext={"Труман " + split + " %, Кристоф " + (100 - split) + " %"}
            onChange={event => onSplit(event.currentTarget.valueAsNumber)} />
        </div>
      ) : (
        <div className="printNotes">
          {pair.map(({ id, caption }, i) => (
            <p key={id} hidden={i === 0 ? split === 0 : split === 100}>{caption}</p>
          ))}
        </div>
      )}
      <figcaption>
        <div className="printLine" aria-live="polite">
          {line ? (
            <>
              <span>Реплика · {line.time}</span>
              <p>«{line.excerpt}»</p>
            </>
          ) : photos ? "Сдвиньте границу или выберите героя. Это разные моменты фильма." : "Два момента фильма. Выберите, с чьей стороны посмотреть."}
        </div>
        {line && photos && <small>Время реплики и кадра различается.</small>}
        {photos && [...credits].map(credit => <small key={credit}>{credit}</small>)}
      </figcaption>
    </figure>
  );
}
