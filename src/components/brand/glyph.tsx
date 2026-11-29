import type { ReactElement, SVGProps } from "react";

/**
 * The eight glyphs the pool brought, kept as one component rather than eight
 * files: inline SVG inherits `currentColor`, costs no request, and cannot be
 * served in the wrong size. The pool shipped the same set as separate files
 * with a hard-coded cream colour, because `currentColor` in a standalone file
 * resolves to black and an icon does not show on a black page — inline, that
 * problem does not exist.
 *
 * Grid 24×24, live area 20×20, stroke 1.5, butt caps, miter joins.
 */
export type GlyphName =
  | "frame"
  | "lens"
  | "fracture"
  | "trace"
  | "fog"
  | "core"
  | "light"
  | "field";

type El =
  | { t: "path"; d: string; o?: number }
  | { t: "circle"; cx: number; cy: number; r: number; solid?: boolean; o?: number };

const GLYPHS: Record<GlyphName, El[]> = {
  // кадр / точка зрения
  frame: [
    { t: "path", d: "M3 8.5V3H8.5" },
    { t: "path", d: "M15.5 3H21v5.5" },
    { t: "path", d: "M21 15.5V21h-5.5" },
    { t: "path", d: "M8.5 21H3v-5.5" },
    { t: "path", d: "M9 12h6", o: 0.3 },
  ],
  // рассмотрение
  lens: [
    { t: "circle", cx: 12, cy: 12, r: 7.5 },
    { t: "circle", cx: 12, cy: 12, r: 2.5 },
    { t: "path", d: "M12 2.5V4.5M12 19.5V21.5M2.5 12H4.5M21.5 12H19.5" },
  ],
  // разрыв
  fracture: [{ t: "path", d: "M12 2.5 10.6 7.4 13.2 10.8 10.3 15.2 13.1 19.1 11.9 21.5" }],
  // причинность
  trace: [
    { t: "circle", cx: 4.5, cy: 19.5, r: 1.75 },
    { t: "circle", cx: 19.5, cy: 4.5, r: 1.75 },
    { t: "path", d: "M6 18c0-7 12-5 12-12" },
    { t: "circle", cx: 12, cy: 12, r: 1.25, solid: true },
  ],
  // незнание
  fog: [
    { t: "path", d: "M2.5 7.5h19" },
    { t: "path", d: "M2.5 11.5h14" },
    { t: "path", d: "M5 15.5h12.5" },
    { t: "path", d: "M5 19.5h8", o: 0.7 },
  ],
  // синтез
  core: [
    { t: "path", d: "M12 3 19.9 7.55V16.45L12 21 4.1 16.45V7.55Z" },
    { t: "path", d: "M12 3V21M4.1 7.55 19.9 16.45M19.9 7.55 4.1 16.45", o: 0.28 },
    { t: "circle", cx: 12, cy: 12, r: 1.75, solid: true },
  ],
  // истина
  light: [
    { t: "path", d: "M12 3 18.5 20.5M12 3 5.5 20.5" },
    { t: "path", d: "M2.5 20.5h19" },
  ],
  // поле данных
  field: [
    { t: "path", d: "M6 2.5C3 8 9 12.5 6 21.5" },
    { t: "path", d: "M12 2.5C9 8 15 12.5 12 21.5" },
    { t: "path", d: "M18 2.5C15 8 21 12.5 18 21.5" },
  ],
};

export interface GlyphProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: GlyphName;
  size?: number;
}

function renderElement(el: El, index: number): ReactElement {
  const opacity = el.o !== undefined ? { opacity: el.o } : undefined;

  if (el.t === "circle") {
    return el.solid ? (
      <circle key={index} cx={el.cx} cy={el.cy} r={el.r} fill="currentColor" stroke="none" {...opacity} />
    ) : (
      <circle key={index} cx={el.cx} cy={el.cy} r={el.r} {...opacity} />
    );
  }

  return <path key={index} d={el.d} {...opacity} />;
}

/**
 * Decorative by default. A glyph next to a heading repeats what the heading
 * already says, so it stays out of the accessibility tree unless a caller
 * passes a label — and no caller here does.
 */
export function Glyph({ name, size = 24, className, ...rest }: GlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      shapeRendering="geometricPrecision"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {GLYPHS[name].map(renderElement)}
    </svg>
  );
}
