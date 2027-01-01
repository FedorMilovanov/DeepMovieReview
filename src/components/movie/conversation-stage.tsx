"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { ReverseProp } from "./scene/reverse";
import { countershotPrint, reversePrint } from "./load-people";

export function ConversationStage({ angle, prop }: { angle: number; prop?: ReverseProp }) {
  const { ambientMedia, backend, forcedColors, reducedMotion, reportRendererFailure } =
    useExperienceQuality();
  const enabled =
    ambientMedia && !forcedColors && !reducedMotion && backend !== "unknown" && backend !== "none";
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<(typeof import("./scene/countershot"))["mountCountershot"]> | null>(null);
  const latest = useRef(angle);
  useLayoutEffect(() => {
    latest.current = angle;
    model.current?.focus(angle);
  }, [angle]);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !enabled) return;
    let cancelled = false;
    const lost = () => {
      if (cancelled) return;
      el.dataset.live = "false";
      reportRendererFailure("movie-countershot");
    };
    import("./scene/countershot")
      .then(({ mountCountershot }) => {
        if (cancelled) return;
        model.current = mountCountershot(el, lost, prop);
        model.current.focus(latest.current, true);
        if (el.dataset.live !== "false") el.dataset.live = "true";
      })
      .catch(lost);
    return () => {
      cancelled = true;
      model.current?.dispose();
      model.current = null;
    };
  }, [enabled, prop, reportRendererFailure]);
  return (
    <div className="conversationStage" data-closeup={angle >= 3 || undefined} aria-hidden="true">
      <picture>
        <img src={prop && angle >= 3 ? reversePrint(prop, angle - 3) : countershotPrint(angle)} width="896" height="480" alt="" draggable={false} />
      </picture>
      {enabled && <canvas ref={canvas} />}
    </div>
  );
}
