"use client";

import type { FilmModuleRenderContext } from "@/components/film-modules/module-components";
import { FilmModuleRenderer } from "@/components/film-modules/film-module-renderer";
import { useEvidenceLensPayload } from "@/components/telescopic/evidence-lens-provider";
import type { FilmModule } from "@/lib/film-package";
import type { SpoilerLevel } from "@/lib/spoilers";
import { formatTimecode } from "@/lib/timecode";

export function FilmModuleList({
  modules,
  context,
  spoilerLevel,
}: {
  modules: FilmModule[];
  context?: FilmModuleRenderContext;
  spoilerLevel?: SpoilerLevel;
}) {
  const payload = useEvidenceLensPayload();
  const resolvedContext: FilmModuleRenderContext | undefined =
    context ??
    (payload && spoilerLevel
      ? {
          evidenceById: new Map(payload.records.map((record) => [record.id, record])),
          formatTimecode,
          spoilerLevel,
          sourcesById: new Map(payload.sources.map((source) => [source.id, source])),
        }
      : undefined);
  return (
    <>
      {modules.map((module) => (
        <FilmModuleRenderer context={resolvedContext} key={module.id} module={module} />
      ))}
    </>
  );
}
