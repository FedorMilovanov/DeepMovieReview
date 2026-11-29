import type { CSSProperties } from "react";

/**
 * Section plates from the art pool (scripts/brand/prepare-art-pool.mjs).
 *
 * One plate per section, 2.39:1 like the hero, 13–40 KB each. They are
 * decoration with a job: they give each section its own air so that a long page
 * of text has chapters you can feel before you read the number.
 *
 * The pool was drawn before the rename, so every plate here was checked for
 * brand marks first — none carries a letter or a name. That is why the app
 * icons from the same pool are not used: those draw the old monogram.
 */
export type SectionArtName = "method" | "route" | "permission" | "evidence" | "craft" | "atlas";

export const sectionArt: Record<SectionArtName, { src: string; note: string }> = {
  method: {
    src: "/art/sect-method.webp",
    note: "Стена, на которой лежит свет из окна",
  },
  route: {
    src: "/art/sect-route.webp",
    note: "Коридор, уходящий в глубину",
  },
  permission: {
    src: "/art/sect-permission.webp",
    note: "Свет, пробивающий тяжёлый занавес",
  },
  evidence: {
    src: "/art/sect-evidence.webp",
    note: "Просмотровый стол с лампой",
  },
  craft: {
    src: "/art/sect-craft.webp",
    note: "Катушки плёнки на тёмной полке",
  },
  atlas: {
    src: "/art/sect-atlas.webp",
    note: "Пустой кинозал из-под балкона",
  },
};

/** One grain tile for every plate: shared, so it is fetched once. */
export const sectionGrainSrc = "/art/tex-grain.webp";

/**
 * Inline style, not a class: the plate path belongs to data, and a CSS file
 * that names five image paths would be a second registry that can drift.
 */
export function plateStyle(name: SectionArtName): CSSProperties {
  return {
    "--section-art": `url("${sectionArt[name].src}")`,
    "--section-grain": `url("${sectionGrainSrc}")`,
  } as CSSProperties;
}
