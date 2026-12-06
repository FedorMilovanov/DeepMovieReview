import type { ArticleSceneStill } from "@/lib/film-package";
import type { ProjectedSceneStudy, SceneStudyConfig } from "@/lib/scene-study";
import { illustrationView } from "@/data/film-illustrations";
import { trumanArticleStills } from "@/data/films/the-truman-show-stills";
import { trumanSceneStudies } from "@/data/films/the-truman-show-scene-studies";

/**
 * Registry of authorial scene-study configurations and the per-film material
 * they may resolve. Routes read through here; the projection itself stays pure
 * and receives the resolved material as context.
 */
const studiesBySlug: Readonly<Record<string, readonly SceneStudyConfig[]>> = {
  "the-truman-show": trumanSceneStudies,
};

const stillsBySlug: Readonly<Record<string, Readonly<Record<string, ArticleSceneStill>>>> = {
  "the-truman-show": trumanArticleStills,
};

export function getSceneStudyConfig(slug: string, studyId: string): SceneStudyConfig | undefined {
  return studiesBySlug[slug]?.find((study) => study.id === studyId);
}

export function listSceneStudies(slug: string): readonly SceneStudyConfig[] {
  return studiesBySlug[slug] ?? [];
}

export function getSceneStudyStills(slug: string): Readonly<Record<string, ArticleSceneStill>> {
  return stillsBySlug[slug] ?? {};
}

export function resolveStudyIllustration(assetId: string): ProjectedSceneStudy["illustration"] {
  return illustrationView(assetId);
}
