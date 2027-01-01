"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { Motive } from "@/data/movie/motives";
import { silhouettes, type Silhouette } from "@/lib/movie/silhouettes";

// Printed and live profiles use the same cuts. The base is deliberately
// outside the canvas, so losing a graphics context never blanks the stage.
function Print({ shape, second }: { shape: Silhouette; second: boolean }) {
  const id = useId();
  const url = (key: string) => "url(#" + id + key + ")";
  const colors = second
    ? ["#215859", "#86d9d4", "#e7fffb", "#3c929c", "#88e8e4", "#336774"]
    : ["#935321", "#ecb353", "#fff3c6", "#bb7633", "#ffe29a", "#925325"];
  return (
    <svg viewBox="-110 0 220 140" aria-hidden="true">
      <defs>
        <linearGradient id={id + "metal"} x1="0" x2="1" y1=".1" y2=".5">
          {colors.map((color, i) => <stop key={i} stopColor={color} offset={i / 5} />)}
        </linearGradient>
        <linearGradient id={id + "bronze"}>
          {["#251c18", "#775435", "#f7d793", "#6e5031", "#332922", "#d4a25a", "#382823"].map((c, i) =>
            <stop key={i} stopColor={c} offset={i / 6} />)}
        </linearGradient>
        <radialGradient id={id + "slate"}>
          <stop stopColor={second ? "#315356" : "#6f5539"} />
          <stop offset="1" stopColor="#0d1318" />
        </radialGradient>
        <pattern id={id + "grain"} width="4" height="2" patternUnits="userSpaceOnUse">
          <path d="M0 0H4" stroke="#00121c" strokeOpacity=".36" strokeWidth=".6" />
        </pattern>
      </defs>
      <g fill="none" stroke={second ? "#8de1e0" : "#ecc28a"}>
        {[76, 80].map((r) => <circle key={r} cy="80" r={r} opacity=".35"
          strokeWidth={r === 76 ? ".3" : "2.5"} strokeDasharray={r === 76 ? "none" : ".3 3.19"} />)}
        <path d="M-91 70H-70M70 70H91M0 5V12" strokeWidth=".6" />
      </g>
      <g transform="translate(0 117)">
        <ellipse rx="87" ry="12" cy="10" fill="#05090b" opacity=".8" />
        <path d="M-78 0V6A78 11 0 0 0 78 6V0Z" fill={url("bronze")} />
        <path d="M-78 1V5A78 11 0 0 0 78 5V1Z" fill="#181a1b" opacity=".84" />
        <ellipse rx="78" ry="11" fill={url("slate")} stroke={url("bronze")} strokeWidth=".8" />
        <ellipse rx="64" ry="8" fill="none" stroke={url("bronze")} strokeWidth=".48" />
        <ellipse rx="54" ry="6" fill={url("slate")} stroke={url("bronze")} strokeWidth=".35" />
        <ellipse rx="40" ry="3" fill="#000" opacity=".56" />
      </g>
      <g className="profilePrint" transform="translate(-44 17.5) scale(.88)" fillRule="evenodd">
        <path d={silhouettes[shape]} transform="translate(1 1.8)" fill="#2c251d" />
        <path d={silhouettes[shape]} fill={url("metal")} />
        <path d={silhouettes[shape]} fill={url("grain")} />
      </g>
    </svg>
  );
}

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
        <Print shape={views[face].figure} second={!!face} />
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
