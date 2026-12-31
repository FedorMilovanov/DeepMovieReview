import { useId, useRef, useState } from "react";
import type { Edition } from "@/data/movie/project";
import { Modal } from "./modal";
import { I, pad } from "./icons";

type Point = Edition["joins"][number]["points"][number];

export function Montage({
  data,
  start,
  visit,
  index,
  reset,
  people,
  close,
  variant,
}: {
  data: Edition;
  close: () => void;
  variant: "end" | "montage";
  start: number;
  visit: (pair: number, point: Point) => void;
  index: () => void;
  reset: () => void;
  people: () => void;
}) {
  const count = data.joins.length;
  const stripId = useId();
  const [cut, setCut] = useState(start);
  const [direction, setDirection] = useState(0);
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  const pair = data.joins[cut];
  function step(delta: number) {
    if (count < 2) return;
    setDirection(delta);
    setCut((i) => (i + count + delta) % count);
  }
  return (
    <Modal
      close={close}
      label={variant === "end" ? "Конец сеанса. Монтажная" : "Монтажная"}
      variant={variant}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || count < 2) return;
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const arrow = e.key === "ArrowRight";
        e.currentTarget
          .querySelectorAll<HTMLButtonElement>(".shuttle button")
          [arrow ? 1 : 0]?.focus({ preventScroll: true });
        step(arrow ? 1 : -1);
      }}
      toolbar={
        <>
          {" "}
          <p>Монтажная</p>
          <div className="shuttle">
            {count > 1 && (
              <button className="icon" aria-label="Предыдущая пара" onClick={() => step(-1)}>
                <I name="left" />
              </button>
            )}
            <span className="slug">
              {pad(cut + 1)} / {pad(count)}
            </span>
            {count > 1 && (
              <button className="icon" aria-label="Следующая пара" onClick={() => step(1)}>
                <I name="right" />
              </button>
            )}
          </div>
        </>
      }
    >
      <section className="workprint">
        <div className="splice" aria-live="polite" aria-atomic="true" data-direction={direction}>
          <h2>
            {pair.title[0]} <em>{pair.title[1]}</em>
          </h2>
          <div
            className="negative"
            key={cut}
            onPointerDown={(e) => {
              if (e.isPrimary && e.button === 0 && count > 1)
                down.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            }}
            onPointerCancel={() => {
              down.current = null;
            }}
            onPointerUp={(e) => {
              const origin = down.current;
              if (origin?.id !== e.pointerId) return;
              down.current = null;
              const dx = e.clientX - origin.x;
              if (Math.abs(dx) > Math.max(32, Math.abs(e.clientY - origin.y) * 1.25)) {
                // Replace the strip before the synthetic click from a swipe.
                step(dx < 0 ? 1 : -1);
              }
            }}
          >
            {pair.points.map((point) => {
              const stop = data.stops[point.part];
              const cue = stop.cues[point.view];
              const art = data.images[cue.img];
              const description = stripId + "-" + point.part;
              return (
                <button
                  type="button"
                  className={"exposure " + stop.object}
                  key={point.part}
                  aria-describedby={description}
                  onClick={() => visit(cut, point)}
                >
                  <span className="edgeNumber">
                    {pad(point.part + 1)}
                    <i />
                  </span>
                  <picture>
                    <img src={art.src} alt="" draggable={false} />
                  </picture>
                  <span className="frameName">
                    {stop.title.join(" ")} <I name="right" />
                  </span>
                  <span hidden id={description}>
                    Перейти к ракурсу «{cue.label}». {art.alt}
                  </span>
                </button>
              );
            })}
          </div>
          <p>{pair.question}</p>
        </div>
        <p className="contactHint">Нажмите на иллюстрацию, чтобы вернуться к сцене.</p>
        <div className="afterShow">
          {variant === "end" && (
            <button type="button" className="peopleLink" onClick={people}>
              Все герои и библейский разбор ↗
            </button>
          )}
          <button className="forward" onClick={index}>
            <I name="list" />
            Все сцены
          </button>
          <button className="stay" onClick={reset}>
            Начать заново
          </button>
        </div>
      </section>
    </Modal>
  );
}
