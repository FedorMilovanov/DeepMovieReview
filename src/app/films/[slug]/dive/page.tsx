import { projectParallel } from "@/data/movie/parallel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFilmPackageBySlug } from "@/data/film-registry";
import {
  filmStillsServable,
  isPreviewContentEnabled,
} from "@/data/site-config";
import { siteIndexingEnabled } from "@/lib/site-indexing";
import { getDiveFear, getDiveMemory, getDiveOpening } from "@/lib/dive-opening";
import { parseSpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";
import {
  listInvestigatableFilmSlugs,
  projectFilmInvestigationForSlug,
} from "@/data/investigation-registry";
import { FilmQuestEngine } from "@/components/investigation/film-quest-engine";
import { DiveExperience } from "@/components/film-article/dive-experience";

type DivePageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    spoilers?: string | string[];
    act?: string | string[];
    legacy?: string;
    view?: string | string[];
  }>;
};
export const dynamicParams = false;

export function generateStaticParams() {
  return listInvestigatableFilmSlugs({
    includePreview: isPreviewContentEnabled(),
  }).map((slug) => ({ slug }));
}

// The article remains the canonical indexed research edition while DIVE is a pilot.
export async function generateMetadata({
  params,
}: DivePageProps): Promise<Metadata> {
  const { slug } = await params;
  const pkg = getFilmPackageBySlug(slug);
  if (
    !pkg ||
    !(pkg.investigation || getDiveOpening(pkg)) ||
    (pkg.film.status !== "published" && !isPreviewContentEnabled())
  )
    return {};
  return {
    title: `Погружение: ${pkg.film.title}`,
    description:
      "Интерактивное исследование фильма: наблюдение, гипотезы, развилки и синтез. Первое путешествие без спойлеров.",
    robots: {
      index: false,
      follow: pkg.film.status === "published" && siteIndexingEnabled(),
    },
    alternates: { canonical: `/films/${slug}` },
  };
}

export default async function FilmDivePage({
  params,
  searchParams,
}: DivePageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const pkg = getFilmPackageBySlug(slug);
  if (!pkg || (pkg.film.status !== "published" && !isPreviewContentEnabled()))
    notFound();
  const level = parseSpoilerLevel(query.spoilers);
  const investigation = projectFilmInvestigationForSlug(slug, level, {
    requestedActSlug: query.act,
    stills: filmStillsServable(),
    includePreview: isPreviewContentEnabled(),
  });
  const view = typeof query.view === "string"
    ? projectParallel(slug)?.essay?.views.find((v) => v.id === query.view)
    : undefined;
  if (investigation && query.legacy !== "1")
    return (
      <FilmQuestEngine
        key={`${slug}:${level}:${investigation.activeActSlug}`}
        investigation={investigation}
        viewpoint={view && { id: view.id, label: view.label, question: view.heading }}
        legacyHref={
          getDiveOpening(pkg)
            ? withSpoilerQuery(
                `/films/${slug}/dive?legacy=1`,
                level === "NONE" ? "MINOR" : level,
              )
            : undefined
        }
      />
    );
  const opening = getDiveOpening(pkg);
  if (!opening) notFound();
  const fear = getDiveFear(pkg, level);
  return (
    <DiveExperience
      startAtSirius={
        (Array.isArray(query.act) ? query.act[0] : query.act)
          ?.trim()
          .toLowerCase() === "sirius"
      }
      title={pkg.film.title}
      articleHref={withSpoilerQuery(`/films/${slug}`, level)}
      journeyHref={`/films/${slug}/dive`}
      fear={fear}
      memory={getDiveMemory(pkg, level)}
      {...opening}
    />
  );
}
