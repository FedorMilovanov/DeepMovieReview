"use client";

import { useEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { useHydrated } from "@/lib/use-hydrated";
import type { BoothFilm, Prop } from "./types";
import type { mountBooth } from "./stage";

type Tool = {
  id: Prop;
  label: string;
  action: [string, string];
  description: [string, string];
  path: string;
};

const tools: Tool[] = [
  {
    id: "camera",
    label: "Камера",
    action: ["Навести резкость", "Общий план"],
    description: [
      "Кинокамера с двумя кассетами и латунным объективом.",
      "В глубине объектива виден синий прожектор.",
    ],
    path: "M3 11h12v10H3z M15 14l6-3v10l-6-3 M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M16 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  },
  {
    id: "lamp",
    label: "Свет",
    action: ["Прочесть надпись", "Отдалить"],
    description: ["Синий прожектор, как в первой сцене разбора.", "На корпусе прожектора написано Sirius."],
    path: "M8 5h8l3 5-6 7H7L4 13z M4 8l9 9 M17 6l4-3 M20 11h2 M12 2V1 M4 14H2v4h8v3 M7 22h6",
  },
  {
    id: "slate",
    label: "Хлопушка",
    action: ["Хлопнуть", "Новый дубль"],
    description: ["Кинохлопушка MOVIE. Планка поднята.", "Хлопушка закрыта. Начинается первый дубль."],
    path: "M3 11h18v10H3z M3 11L2 7l17-5 1 4z M7 6l3 3 M13 4l3 3 M7 11l-2 4 M14 11l-2 4 M20 11l-2 4 M3 15h18",
  },
];

export function Bench({
  film,
  visible,
  onPose,
}: {
  film: BoothFilm;
  visible: boolean;
  onPose: (prop: Prop, detail: boolean) => void;
}) {
  const { ambientMedia, backend, forcedColors, reportRendererFailure } = useExperienceQuality();
  const hydrated = useHydrated();
  const ref = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<typeof mountBooth> | null>(null);
  const [tool, setTool] = useState(tools[0]);
  const [close, setClose] = useState(false);

  const [lost, setLost] = useState(false);
  const enabled =
    ambientMedia && visible && backend !== "unknown" && backend !== "none" && !forcedColors && !lost;
  const drag = useRef<{ id: number; x: number; moved: boolean } | null>(null);
  const latest = useRef({ id: tool.id, close });
  useEffect(() => {
    latest.current = { id: tool.id, close };
    model.current?.pose(tool.id, close);
  }, [tool.id, close]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !enabled) return;
    let cancelled = false;
    const fallback = () => {
      if (cancelled) return;
      delete canvas.dataset.ready;
      setLost(true);
      reportRendererFailure("movie-booth");
    };
    void import("./stage")
      .then(({ mountBooth }) => {
        if (cancelled) return;
        const bench = mountBooth(canvas, film, fallback);
        model.current = bench;
        bench.pose(latest.current.id, latest.current.close, 0, true);
        canvas.dataset.ready = "true";
      })
      .catch(fallback);
    return () => {
      cancelled = true;
      delete canvas.dataset.ready;
      model.current?.dispose();
      model.current = null;
      drag.current = null;
    };
  }, [enabled, film, reportRendererFailure]);
  function select(next: Tool, detail: boolean) {
    drag.current = null;
    setTool(next);
    setClose(detail);
    onPose(next.id, detail);
  }
  const action = tool.action[Number(close)];
  const desc = tool.description[Number(close)];
  return (
    <div className="booth" data-prop={tool.id} data-detail={close}>
      <div className="boothTable">
        <picture>
          <img
            className="boothPrint"
            alt={desc}
            width={1100}
            height={820}
            fetchPriority="high"
            draggable={false}
            src={"/movie/booth/" + tool.id + (close ? "-detail" : "") + ".webp"}
          />
        </picture>
        <canvas
          key={String(enabled)}
          ref={ref}
          className="boothCanvas"
          aria-hidden="true"
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary || !model.current) return;
            drag.current = { id: e.pointerId, x: e.clientX, moved: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start || start.id !== e.pointerId) return;
            const dx = e.clientX - start.x;
            if (Math.abs(dx) > 5) start.moved = true;
            if (start.moved)
              model.current?.pose(
                tool.id,
                false,
                Math.max(-2.8, Math.min(2.8, (dx * 5) / e.currentTarget.clientWidth)),
              );
          }}
          onPointerUp={(e) => {
            const start = drag.current;
            if (!start || start.id !== e.pointerId) return;
            drag.current = null;
            if (!start.moved) select(tool, !close);
            else model.current?.pose(tool.id, close);
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.id !== e.pointerId) return;
            drag.current = null;
            model.current?.pose(tool.id, close);
          }}
        />
      </div>
      <div className="boothControls">
        {hydrated && (
          <>
            <button
              type="button"
              className="boothAction"
              onClick={() => select(tool, !close)}
              aria-pressed={close}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 3H4v4M16 3h4v4M8 21H4v-4M16 21h4v-4" />
                <circle cx="12" cy="12" r="4" />
              </svg>
              {action}
            </button>
            <div role="group" aria-label="Предметы на съёмочной площадке" className="boothSwitch">
              {tools.map((t) => (
                <button
                  type="button"
                  className="boothChoice"
                  key={t.id}
                  aria-pressed={t.id === tool.id}
                  onClick={() => select(t, false)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={t.path} />
                  </svg>
                  {t.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
