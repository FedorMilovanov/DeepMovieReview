import { useId } from "react";
import { silhouettes, type Silhouette } from "@/lib/movie/silhouettes";

// Printed and live profiles use the same cuts. The base is deliberately
// outside the canvas, so losing a graphics context never blanks the stage.
export function ProfilePrint({ shape, second }: { shape: Silhouette; second: boolean }) {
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
