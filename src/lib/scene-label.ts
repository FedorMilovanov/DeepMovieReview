import type { FilmSceneRecord } from "./film-package";
import { canRevealSpoiler, type SpoilerLevel } from "./spoilers";

/**
 * When a scene's name may be printed.
 *
 * A scene has two independent spoiler facts. `spoilerLevel` says where the unit
 * lies in the film; on the canonical Truman package that is derived from the
 * measured end timestamp. `labelSpoilerLevel` says what the name gives away —
 * «Память об отце» names a death the article only narrates several chapters
 * later, and «Водобоязнь и паром» names the ramp the article reaches in its
 * third chapter. Reading the second fact off the first one was measured as a
 * leak: at level NONE the scene index printed four late-chapter synopses while
 * the article around it withheld them.
 *
 * Fail closed: an unset label level follows the scene level (a label is assumed
 * no weaker than its own scene), and a label level is never allowed below the
 * scene level — the integrity layer rejects that instead of trusting it.
 */
export function sceneLabelLevel(
  scene: Pick<FilmSceneRecord, "spoilerLevel" | "labelSpoilerLevel">,
): SpoilerLevel {
  return scene.labelSpoilerLevel ?? scene.spoilerLevel;
}

/** Whether the reader may read this scene's name at their current level. */
export function canShowSceneLabel(
  scene: Pick<FilmSceneRecord, "spoilerLevel" | "labelSpoilerLevel">,
  readerLevel: SpoilerLevel,
): boolean {
  return canRevealSpoiler(readerLevel, sceneLabelLevel(scene));
}

/**
 * The name to print, or `undefined` when the name itself is still withheld.
 *
 * Callers must print a neutral line instead of falling back to a different
 * label: a shortened or anonymised name would still narrow the film down.
 */
export function readableSceneLabel(
  scene: Pick<FilmSceneRecord, "spoilerLevel" | "labelSpoilerLevel" | "shortLabel">,
  readerLevel: SpoilerLevel,
): string | undefined {
  return canShowSceneLabel(scene, readerLevel) ? scene.shortLabel : undefined;
}

/**
 * Neutral stand-in for a scene whose name is withheld. It carries the position
 * in the registry and the timestamp — both already public on this level — and
 * nothing else.
 */
export function withheldSceneLabel(scene: Pick<FilmSceneRecord, "sequenceIndex">): string {
  return `Сцена ${String(scene.sequenceIndex).padStart(2, "0")}`;
}
