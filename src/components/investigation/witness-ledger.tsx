"use client";

import { useId, useState } from "react";
import type { InvestigationCard } from "@/lib/truman-investigation";

type View = "truman" | "witness";

/**
 * Движение I — «Утро за стеклом».
 * One morning, read twice. The reader picks a beat; the right panel answers
 * with the two incompatible framings the film plants on purpose.
 */
type InvestigationStill = { src: string; avifSrc: string; width: number; height: number; alt: string; caption: string; note: string; credit: string };

export function WitnessLedger({ cards, still }: { cards: InvestigationCard[]; still: InvestigationStill | null }) {
  const [activeId, setActiveId] = useState(cards[3]?.id ?? cards[0].id);
  const [view, setView] = useState<View>("truman");
  const active = cards.find((card) => card.id === activeId) ?? cards[0];
  const viewId = useId();

  return (
    <div className="invMovementGrid invLedger">
      <div className="invLedgerBeats" role="group" aria-label="Такты утра — выберите такт">
        <ol className="invBeatList">
          {cards.map((card, index) => (
            <li key={card.id}>
              <button
                type="button"
                className="invBeat"
                aria-pressed={card.id === activeId}
                onClick={() => setActiveId(card.id)}
              >
                <span className="invBeatIndex" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className="invBeatBody">
                  <span className="invBeatTime">{card.time}</span>
                  <span className="invBeatLabel">{card.beat}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {still ? (
          <figure className="invStill">
            <picture>
              <source type="image/avif" srcSet={still.avifSrc} />
              <img src={still.src} width={still.width} height={still.height} alt={still.alt} loading="lazy" decoding="async" />
            </picture>
            <figcaption>
              <span>{still.caption}</span>
              <small>{still.note}</small>
              <small>{still.credit}</small>
            </figcaption>
          </figure>
        ) : null}
      </div>

      <div className="invLedgerPanel" aria-live="polite" aria-atomic="false">
        <div className="invViewToggle" role="group" aria-label="Чьими глазами читаем утро">
          <button type="button" aria-pressed={view === "truman"} onClick={() => setView("truman")}>Глазами Трумана</button>
          <button type="button" aria-pressed={view === "witness"} onClick={() => setView("witness")}>Глазами свидетеля</button>
        </div>

        <div className="invViewPanel" id={viewId} key={`${active.id}-${view}`}>
          <p className="invViewTag">{view === "truman" ? "Как это выглядит изнутри дня" : "Как это выглядит снаружи дня"} · <span lang="en">{active.time}</span></p>
          <p className="invViewText">{view === "truman" ? active.trumanView : active.witnessView}</p>
          <dl className="invRecordBasis">
            <div><dt>На записи есть</dt><dd>{active.observation}</dd></div>
            <div><dt>Предел записи</dt><dd>{active.observationNote}</dd></div>
            <div><dt>Материал</dt><dd>{active.material}</dd></div>
          </dl>
          <a className="invLedgerLink" href={`/films/the-truman-show?spoilers=none#evidence-${active.id}`}>
            Опора в реестре издания <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
  );
}
