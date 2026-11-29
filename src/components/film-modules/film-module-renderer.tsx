import { FinalSynthesisModuleView } from "@/components/film-modules/final-synthesis-view";
import {
  AutopsyModuleView,
  BiblicalSynthesisModuleView,
  CharactersModuleView,
  CraftModuleView,
  type FilmModuleRenderContext,
  DecisionModuleView,
  FamilyYouthModuleView,
  MeaningModuleView,
  MoralAnalysisModuleView,
  PermissionModuleView,
  RelationshipModuleView,
  SourcesMethodModuleView,
  StoryModuleView,
  TeachingSignalsModuleView,
} from "@/components/film-modules/module-components";
import { assertNever, type FilmModule } from "@/lib/film-package";
import { projectFilmModules } from "@/lib/film-module-projection";
import type { SpoilerLevel } from "@/lib/spoilers";

type FilmModuleRendererProps = {
  module: FilmModule;
  context?: FilmModuleRenderContext;
};

export function getVisibleFilmModules(modules: FilmModule[], spoilerLevel: SpoilerLevel) {
  return projectFilmModules(modules, spoilerLevel);
}

/** Presentation only: spoiler policy has already been resolved by projectFilmModules. */
export function FilmModuleRenderer({ module, context }: FilmModuleRendererProps) {
  switch (module.kind) {
    case "story": return <StoryModuleView module={module} context={context} />;
    case "characters": return <CharactersModuleView module={module} context={context} />;
    case "relationship": return <RelationshipModuleView module={module} context={context} />;
    case "family-youth": return <FamilyYouthModuleView module={module} context={context} />;
    case "meaning": return <MeaningModuleView module={module} context={context} />;
    case "teaching-signals": return <TeachingSignalsModuleView module={module} context={context} />;
    case "permission": return <PermissionModuleView module={module} />;
    case "craft": return <CraftModuleView module={module} context={context} />;
    case "autopsy": return <AutopsyModuleView module={module} />;
    case "decision": return <DecisionModuleView module={module} context={context} />;
    case "moral-analysis": return <MoralAnalysisModuleView module={module} context={context} />;
    case "biblical-synthesis": return <BiblicalSynthesisModuleView module={module} />;
    case "final-synthesis": return <FinalSynthesisModuleView module={module} context={context} />;
    case "sources-method": return <SourcesMethodModuleView module={module} />;
    default: return assertNever(module);
  }
}

export function FilmModuleList({
  modules,
  context,
}: {
  modules: FilmModule[];
  context?: FilmModuleRenderContext;
}) {
  return (
    <>
      {modules.map((module) => (
        <FilmModuleRenderer context={context} key={module.id} module={module} />
      ))}
    </>
  );
}
