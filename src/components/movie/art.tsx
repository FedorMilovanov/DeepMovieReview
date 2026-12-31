import { useState, useEffect, useRef } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { Edition } from "@/data/movie/project";

type Visual = {
  dispose: () => void;
  focus: (index: number) => void;
  turn?: (angle: number, immediate: boolean) => void;
};
type Kind = Edition["stops"][number]["object"];
const lampPoses = [58, 90, 12];
async function prepare(kind: Kind) {
  if (kind === "lamp") {
    const { mountLamp } = await import("./scene/sirius-stage");
    return (canvas: HTMLCanvasElement, lost: () => void): Visual => {
      const model = mountLamp(canvas, lost);
      return {
        dispose: model.dispose,
        focus: (i) => model.pose(lampPoses[i], i === 1, false),
        turn: (a, now) => model.pose(a, false, now),
      };
    };
  }
  if (kind === "television") return (await import("./scene/television")).mountTelevision;
  if (kind === "projector") return (await import("./scene/projector")).mountProjector;
  if (kind === "theatre") return (await import("./scene/theatre")).mountTheatre;
  if (kind === "rain") return (await import("./scene/rain")).mountRain;
  if (kind === "globe") return (await import("./scene/globe")).mountGlobe;
  throw Error("No 3D surface");
}
export function Art({
  part,
  view,
  images,
  paused,
  select,
  compare,
  reply,
  respond,
}: {
  compare: () => void;
  reply: number | null;
  respond: (i: number) => void;
  part: Edition["stops"][number];
  view: number;
  images: Edition["images"];
  paused: boolean;
  select: (n: number) => void;
}) {
  const kind = part.object;
  const { ambientMedia, backend, forcedColors, reportRendererFailure } = useExperienceQuality();
  const enabled =
    ambientMedia && backend !== "unknown" && backend !== "none" && !forcedColors && kind !== "plate";
  const [delivery, setDelivery] = useState<"static" | "live" | "lost">("static");
  const viewAtStart = useRef(view);
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<Visual | null>(null);
  const previous = useRef<number | null>(null);
  const angle = useRef(lampPoses[view]);
  const drag = useRef<{ x: number; angle: number; pid: number } | null>(null);
  const current = part.cues[view];
  const image = images[current.img];
  const spin = (delta: number, instant = false) => {
    angle.current += delta;
    model.current?.turn?.(angle.current, instant);
  };
  useEffect(() => {
    const target = canvas.current;
    if (!target || !enabled) return;
    let closed = false,
      failed = false;
    const lost = () => {
      failed = true;
      if (!closed) {
        setDelivery("lost");
        reportRendererFailure("movie-" + kind);
      }
    };
    prepare(kind)
      .then((mount) => {
        if (closed) return;
        model.current = mount(target, lost);
        if (failed) return;
        model.current.focus(viewAtStart.current);
        setDelivery("live");
      })
      .catch(lost);
    return () => {
      closed = true;
      model.current?.dispose();
      model.current = null;
    };
  }, [enabled, kind, reportRendererFailure]);
  useEffect(() => {
    viewAtStart.current = view;
    angle.current = lampPoses[view];
    model.current?.focus(view);
  }, [view]);
  useEffect(() => {
    if (
      kind === "rain" &&
      model.current &&
      "pause" in model.current &&
      typeof model.current.pause === "function"
    )
      model.current.pause(paused);
  }, [paused, kind, delivery]);
  const active = delivery === "live" && enabled;
  return (
    <figure className={"art " + kind} data-live={active} data-look={view}>
      <div className="volume">
        <picture>
          <img key={current.img} className="print" src={image.src} alt={image.alt} draggable={false} />
        </picture>
        {kind !== "plate" && (
          <canvas
            key={String(enabled)}
            ref={canvas}
            aria-hidden="true"
            onPointerDown={(e) => {
              if (kind !== "lamp" || !e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              previous.current = e.clientX;
              drag.current = { x: e.clientX, angle: angle.current, pid: e.pointerId };
            }}
            onPointerMove={(e) => {
              if (!drag.current || drag.current.pid !== e.pointerId || previous.current === null) return;
              spin(((previous.current - e.clientX) * 300) / e.currentTarget.clientWidth, true);
              previous.current = e.clientX;
            }}
            onLostPointerCapture={() => {
              drag.current = null;
              previous.current = null;
            }}
          />
        )}
      </div>
      <figcaption>
        {kind === "lamp" && (
          <>
            {active && (
              <button type="button" className="spin" aria-label="Повернуть влево" onClick={() => spin(-34)}>
                ↶
              </button>
            )}
            <button
              type="button"
              className="inspect"
              onClick={() => {
                const pose = view === 1 ? 0 : 1;
                select(pose);
              }}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="6.8" />
                <path d="m15 15 6 6M6.5 10h7" />
                {view !== 1 && <path d="M10 6.5v7" />}
              </svg>
              {view === 1 ? "Общий план" : "Прочесть надпись"}
            </button>
            {active && (
              <button type="button" className="spin" aria-label="Повернуть вправо" onClick={() => spin(34)}>
                ↷
              </button>
            )}
          </>
        )}
        {kind === "globe" && (
          <button className="inspect" type="button" onClick={() => select(view === 1 ? 2 : 1)}>
            {view === 1 ? "Весь океан" : "Приблизить Фиджи"} ◎
          </button>
        )}
        {kind === "rain" && (
          <button className="inspect" type="button" onClick={() => select((view + 1) % 3)}>
            Сменить ракурс ⟳
          </button>
        )}
        {kind === "television" && (
          <button className="inspect" type="button" onClick={() => select((view + 1) % 3)}>
            {["Переключить канал", "Выключить телевизор", "Вернуть эфир"][view]}　⏻
          </button>
        )}
        {(kind === "theatre" || kind === "projector") && (
          <button type="button" className="inspect" onClick={() => select((view + 1) % 3)}>
            {kind === "theatre"
              ? ["За кулисы", "Открыть небо", "К горизонту"][view]
              : (active
                  ? ["Пустить плёнку", "Остановить", "Общий план"]
                  : ["К катушкам", "К объективу", "Общий план"])[view]}
          </button>
        )}
        {part.prompt?.view === view ? (
          <div className="answers" role="group" aria-label={part.prompt.question}>
            {part.prompt.answers.map((answer, i) => (
              <button
                type="button"
                className="inspect"
                aria-pressed={reply === i}
                key={answer.label}
                onClick={() => respond(i)}
              >
                {answer.label}
              </button>
            ))}
          </div>
        ) : (
          part.pair && (
            <button className="inspect pairAction" type="button" onClick={compare}>
              {part.pair.label}　↗
            </button>
          )
        )}
        <span className="origin">
          {active
            ? "Авторская 3D-сцена"
            : kind === "plate"
              ? "Редакционная иллюстрация"
              : "Авторская иллюстрация"}
        </span>
      </figcaption>
    </figure>
  );
}
