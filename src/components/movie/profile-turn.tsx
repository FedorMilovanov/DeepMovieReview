"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { Motive } from "@/data/movie/motives";
import { ProfilePrint } from "./profile-print";
import type { Silhouette } from "@/lib/movie/silhouettes";

type Face = 0 | 1;
type Sculpture = ReturnType<(typeof import("./scene/double-profile"))["mountProfile"]>;

export function ProfileTurn({ views, face, choose }: {
  views: [Motive, Motive];
  face: Face;
  choose: (n: Face) => void;
}) {
  const { ambientMedia, backend, forcedColors, reducedMotion, reportRendererFailure } = useExperienceQuality();
  const enabled = ambientMedia && !forcedColors && !reducedMotion && backend !== "unknown" && backend !== "none";
  const canvas = useRef<HTMLCanvasElement>(null);
  const sculpture = useRef<Sculpture | null>(null);
  const origin = useRef<{ id: number; x: number; fraction: number } | null>(null);
  const moved = useRef(false);
  const a = views[0].figure, b = views[1].figure;
  const last = useRef<[Silhouette, Silhouette, Face]>([a, b, face]);
  useLayoutEffect(() => {
    last.current = [a, b, face];
    sculpture.current?.set(a, b, face);
    origin.current = null;
  }, [a, b, face]);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !enabled) return;
    let cancelled = false;
    function lost() {
      if (!cancelled && el) {
        el.dataset.live = "false";
        sculpture.current = null;
        reportRendererFailure("movie-profile");
      }
    }
    import("./scene/double-profile").then(({ mountProfile }) => {
      if (cancelled) return;
      const model = mountProfile(el, lost);
      sculpture.current = model;
      model.set(...last.current);
      if (el.dataset.live !== "false") el.dataset.live = "true";
    }).catch(lost);
    return () => {
      cancelled = true;
      sculpture.current?.dispose();
      sculpture.current = null;
    };
  }, [enabled, reportRendererFailure]);
  const flip = face ? 0 : 1;
  return (
    <div className="profileTurn" data-face={face}>
      <button
        type="button"
        className="turnObject"
        aria-label={"Повернуть скульптуру. Другой взгляд — " + views[flip].label}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          moved.current = false;
          origin.current = { id: e.pointerId, x: e.clientX, fraction: face };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const start = origin.current;
          if (!start || start.id !== e.pointerId) return;
          const dx = Math.abs(e.clientX - start.x);
          if (!moved.current && dx < 6) return;
          moved.current = true;
          const progress = Math.min(1, dx / (e.currentTarget.clientWidth * 0.4));
          start.fraction = face ? 1 - progress : progress;
          sculpture.current?.drag(start.fraction);
        }}
        onPointerUp={(e) => {
          const start = origin.current;
          if (start?.id !== e.pointerId) return;
          origin.current = null;
          if (moved.current && Math.abs(start.fraction - face) > 0.44) choose(flip);
          else sculpture.current?.turn(face);
        }}
        onLostPointerCapture={(e) => {
          if (origin.current?.id !== e.pointerId) return;
          origin.current = null;
          sculpture.current?.turn(face);
        }}
        onClick={(e) => {
          if (!e.detail || !moved.current) choose(flip);
          moved.current = false;
        }}
      >
        <ProfilePrint shape={views[face].figure} second={!!face} />
        {enabled && <canvas ref={canvas} aria-hidden="true" />}
        <span aria-hidden="true">↶　Повернуть　↷</span>
      </button>
      <div className="turnChoices" role="group" aria-label="Две версии">
        {views.map((v, i) => (
          <button type="button" key={v.figure} aria-pressed={i === face} onClick={() => choose(i === 1 ? 1 : 0)}>
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}
