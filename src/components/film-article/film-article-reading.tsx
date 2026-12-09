import { readingOutlineHandoverScript } from "@/lib/reading-outline-handover";
import { notFound } from "next/navigation";
import { ArticleView } from "@/components/film-article/article-view";
import { FilmEntryPlate } from "@/components/film-article/film-entry-plate";
import { HashTarget } from "@/components/hash-target";
import { getArticleMeasurementBundle } from "@/data/article-measurements";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { listSceneStudies } from "@/data/scene-studies";
import { filmStillsServable } from "@/data/site-config";
import { projectFilmModule } from "@/lib/film-module-projection";
import { projectArticleSections } from "@/lib/film-article";
import { sceneStudyDoor } from "@/lib/scene-study";
import { canRevealSpoiler, spoilerLevelName, withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";
import type { FilmPackage } from "@/lib/film-package";
import type { SessionInvite } from "@/components/film-session/session-invitation";

export function FilmArticleReading({ filmPackage, spoilerLevel, sessionInvite, bondsInvite }: { filmPackage: FilmPackage; spoilerLevel: SpoilerLevel; sessionInvite?: SessionInvite; bondsInvite?: SessionInvite }) {
  if (!filmPackage.article) notFound();
  const measurements = getArticleMeasurementBundle(filmPackage.film.slug);
  if (!measurements) notFound();

  // Stills follow the rights switch, not the publication status: publishing the
  // analysis did not clear the right to reproduce frames of the film.
  const projection = projectArticleSections(filmPackage.article, spoilerLevel, {
    stills: filmStillsServable(),
  });
  const finalModule = filmPackage.modules.find(module => module.kind === "final-synthesis");
  const finalProjection = finalModule ? projectFilmModule(finalModule, spoilerLevel) : null;
  // One rule decides the door, and it is the study's own gate — not the level of
  // the paragraph the study is anchored to. The article is allowed to state the
  // price (allowRise), so the door survives at lower levels; the copy it prints
  // comes from the same value the gate was computed from.
  //
  // The price has to be visible where the door is, which is two places: the
  // inline study entry beside the paragraph, and the micro door row under the
  // article header. Both read `hasRisingDoor`/`studyRaisesTo` below; a door that
  // raises the level where the notice cannot be rendered is not shown at all.
  const primaryStudy = listSceneStudies(filmPackage.film.slug)[0];
  const studyDoor = primaryStudy
    ? sceneStudyDoor(primaryStudy, spoilerLevel, {
        allowRise: true,
        hrefForLevel: (level) =>
          withSpoilerQuery(`/films/${filmPackage.film.slug}/study/${primaryStudy.id}`, level),
      })
    : { state: "hidden" as const };
  const studyRaisesTo = studyDoor.state === "rises" ? spoilerLevelName(studyDoor.requiredLevel) : undefined;
  const sceneStudyEntry = primaryStudy && studyDoor.state !== "hidden"
    ? {
        href: studyDoor.href,
        title: primaryStudy.title,
        standfirst: primaryStudy.standfirst,
        anchorBlockId: primaryStudy.articleAnchorBlockId,
        raisesTo: studyRaisesTo,
        // The gate itself, not the reader's level: the entry has to be able to
        // name the price exactly whether the door is open or rising.
        gateLabel: spoilerLevelName(primaryStudy.minimumSpoilerLevel),
      }
    : undefined;
  const doorRow = {
    study: sceneStudyEntry,
    studyRaisesTo,
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Фильмы", item: "/films" },
      { "@type": "ListItem", position: 2, name: filmPackage.film.title, item: `/films/${filmPackage.film.slug}` },
    ],
  };

  return (
    <>
      {/* Runs while parsing, before the contents list and the article body below
          it exist, so it cannot flash-then-vanish. The initial deep-link landing
          is owned by <ReaderInitialAnchor /> in the root layout. */}
      <script id="reading-outline-handover" dangerouslySetInnerHTML={{ __html: readingOutlineHandoverScript }} />
      <script
        type="application/ld+json"
        // The object is built from the film package, never from user input.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <HashTarget />
      <ArticleView
        article={filmPackage.article}
        filmSlug={filmPackage.film.slug}
        filmTitle={filmPackage.film.title}
        projection={projection}
        synthesis={finalProjection?.kind === "final-synthesis" ? finalProjection : undefined}
        spoilerLevel={spoilerLevel}
        describeMeasurement={measurements.describe}
        evidenceById={new Map((filmPackage.evidence ?? [])
          .filter((record) => canRevealSpoiler(spoilerLevel, record.spoilerLevel))
          .map((record) => [record.id, record]))}
        contextSourcesById={new Map((getProductionDossier(filmPackage.film.slug)?.sources ?? []).map((source) => [source.id, source]))}
        formatTimecode={measurements.formatTimecode}
        sessionInvite={sessionInvite} bondsInvite={bondsInvite}
        moduleHeadings={Object.fromEntries(
          filmPackage.modules.map((filmModule) => [filmModule.id, filmModule.heading]),
        )}
        entryPlate={<FilmEntryPlate filmPackage={filmPackage} />}
        sceneStudyEntry={doorRow.study}
        doorLevelNotice={doorRow.studyRaisesTo}
      />
    </>
  );
}
