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
    case "story": return <StoryModuleView context={context} module={module} />;
    case "characters": return <CharactersModuleView module={module} context={context} />;
    case "relationship": return <RelationshipModuleView module={module} context={context} />;
    case "family-youth": return <FamilyYouthModuleView context={context} module={module} />;
    case "meaning": return <MeaningModuleView context={context} module={module} />;
    case "teaching-signals": return <TeachingSignalsModuleView context={context} module={module} />;
    case "permission": return <PermissionModuleView module={module} />;
    case "craft": return <CraftModuleView module={module} context={context} />;
    case "autopsy": return <AutopsyModuleView context={context} module={module} />;
    case "decision": return <DecisionModuleView context={context} module={module} />;
    case "moral-analysis": return <MoralAnalysisModuleView context={context} module={module} />;
    case "biblical-synthesis": return <BiblicalSynthesisModuleView context={context} module={module} />;
    case "final-synthesis": return <FinalSynthesisModuleView context={context} module={module} />;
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
