import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { playSplice, type Splice } from "./optics";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { Edition } from "@/data/movie/project";

type Visual = {
  dispose: () => void;
  focus: (index: number, immediate?: boolean) => void;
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
        focus: (i, immediate = false) => model.pose(lampPoses[i], i === 1, immediate),
        turn: (a, now) => model.pose(a, false, now),
      };
    };
  }
  if (kind === "television") return (await import("./scene/television")).mountTelevision;
  if (kind === "projector") return (await import("./scene/projector")).mountProjector;
  if (kind === "theatre") return (await import("./scene/theatre")).mountTheatre;
  if (kind === "rain") return (await import("./scene/rain")).mountRain;
  if (kind === "globe") return (await import("./scene/globe")).mountGlobe;
  if (kind === "kitchen") return (await import("./scene/kitchen")).mountKitchen;
  if (kind === "seat") return (await import("./scene/seat")).mountSeat;
  if (kind === "mirror") return (await import("./scene/mirror")).mountMirror;
  if (kind === "vessel") return (await import("./scene/vessel")).mountVessel;
  throw Error("No 3D surface");
}
export function Art({
  suspended,
  splice,
  part,
  view,
  images,
  paused,
  select,
  compare,
  reply,
  respond,
}: {
  splice: Splice | null;
  suspended: boolean;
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
  const { ambientMedia, backend, forcedColors, reducedMotion, reportRendererFailure } =
    useExperienceQuality();
  const enabled =
    !suspended &&
    ambientMedia &&
    backend !== "unknown" &&
    backend !== "none" &&
    !forcedColors &&
    !reducedMotion;
  const [delivery, setDelivery] = useState<"static" | "live" | "lost">("static");
  if (!enabled && delivery === "live") setDelivery("static");
  const viewAtStart = useRef(view);
  const canvas = useRef<HTMLCanvasElement>(null);
  const print = useRef<HTMLImageElement>(null);
  const exposure = useRef<ReturnType<typeof playSplice>>(null);
  const arrival = useRef(enabled ? splice : null);
  const model = useRef<Visual | null>(null);
  const angle = useRef(lampPoses[view]);
  const drag = useRef<{ x: number; angle: number; pid: number; moved: boolean } | null>(null);
  const tabletop = kind === "kitchen" || kind === "seat" || kind === "vessel" || kind === "mirror";
  const current = part.cues[view];
  const image = images[current.img];
  const spin = (delta: number, instant = false) => {
    angle.current += delta;
    model.current?.turn?.(angle.current, instant);
  };
  // The keyed stage owns the splice. Opening a dialog or enabling motion
  // partway through a shot must never replay it.
  useLayoutEffect(() => {
    if (!arrival.current || !print.current) return;
    const film = playSplice(print.current, arrival.current);
    exposure.current = film;
    return () => film?.finish();
  }, []);
  useLayoutEffect(() => {
    if (!enabled || paused || !splice) exposure.current?.finish();
  }, [enabled, paused, splice]);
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
    // Load code during the cut, defer synchronous GPU setup until the
    // destination is visible. A late import never paints an obsolete pose.
    const film = exposure.current;
    const painted = film?.done.then(
      () =>
        new Promise<void>((resolve) => {
          // The final poster should paint before even a slow GPU starts compiling.
          if (closed || document.hidden) resolve();
          else requestAnimationFrame(() => resolve());
        }),
    );
    Promise.all([prepare(kind), painted])
      .then(([mount]) => {
        if (closed) return;
        model.current = mount(target, lost);
        if (failed) return;
        model.current.focus(viewAtStart.current, true);
        setDelivery("live");
      })
      .catch(lost);
    return () => {
      closed = true;
      model.current?.dispose();
      model.current = null;
    };
  }, [enabled, kind, reportRendererFailure]);
  useLayoutEffect(() => {
    viewAtStart.current = view;
    drag.current = null;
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
          <img
            ref={print}
            key={current.img}
            className="print"
            src={image.src}
            alt={image.alt}
            draggable={false}
          />
        </picture>
        <canvas
          key={String(enabled)}
          ref={canvas}
          aria-hidden="true"
          onPointerDown={(e) => {
            if (!model.current?.turn || !e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX,
              angle: tabletop ? 0 : angle.current,
              pid: e.pointerId,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start || start.pid !== e.pointerId) return;
            const dx = e.clientX - start.x;
            if (!start.moved && Math.abs(dx) < 5) return;
            start.moved = true;
            const degrees = (300 * dx) / e.currentTarget.clientWidth;
            angle.current = start.angle + (tabletop ? degrees : -degrees);
            model.current?.turn?.(angle.current, true);
          }}
          onPointerUp={(e) => {
            const start = drag.current;
            if (!start || start.pid !== e.pointerId) return;
            drag.current = null;
            if (!start.moved) select(tabletop ? (view + 1) % 3 : view === 1 ? 0 : 1);
            else if (tabletop) model.current?.focus(view);
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.pid !== e.pointerId) return;
            drag.current = null;
            if (tabletop) model.current?.focus(view);
          }}
        />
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
        {tabletop && part.prompt?.view !== view && (
          <button type="button" className="inspect" onClick={() => select((view + 1) % 3)}>
            {kind === "kitchen"
              ? ["К зрителю", "За этикетку", "К столу"][view]
              : kind === "seat"
                ? ["Сесть рядом", "Поднять сиденье", "На своё место"][view]
                : kind === "vessel"
                  ? ["К горлышку", "", "К началу бури"][view]
                  : ["Открыть книгу", "Взглянуть в зеркало", "К объективу"][view]}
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
          <div className="answers" role="group" aria-labelledby="movie-question">
            <span id="movie-question">{part.prompt.question}</span>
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
          {kind === "kitchen" && view === 2
            ? "Объектив за этикеткой — образ автора"
            : kind === "vessel" && view === 1
              ? "Можно пропустить и идти дальше"
              : kind === "mirror" && view === 2
                ? "Отражение зала — образ автора"
                : active
                  ? "Авторская 3D-сцена"
                  : "Авторская иллюстрация"}
        </span>
      </figcaption>
    </figure>
  );
}
