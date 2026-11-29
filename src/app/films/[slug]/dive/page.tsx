import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { filmPackages, getFilmPackageBySlug } from "@/data/film-registry";
import {
  filmStillsServable,
  isPreviewContentEnabled,
} from "@/data/site-config";
import { siteIndexingEnabled } from "@/lib/site-indexing";
import { getDiveFear, getDiveMemory, getDiveOpening } from "@/lib/dive-opening";
import { parseSpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";
import { projectFilmInvestigation } from "@/lib/film-investigation";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { illustrationView } from "@/data/film-illustrations";
import {
  describeTrumanMeasurement,
  trumanMeasurementMetadata,
} from "@/data/films/the-truman-show-master-windows";
import { FilmQuestEngine } from "@/components/investigation/film-quest-engine";
import { DiveExperience } from "@/components/film-article/dive-experience";

type DivePageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    spoilers?: string | string[];
    act?: string | string[];
    legacy?: string;
  }>;
};
export const dynamicParams = false;

export function generateStaticParams() {
  const preview = isPreviewContentEnabled();
  return filmPackages
    .filter(
      (pkg) =>
        (preview || pkg.film.status === "published") &&
        (pkg.investigation || getDiveOpening(pkg)),
    )
    .map((pkg) => ({ slug: pkg.film.slug }));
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
  const investigation = projectFilmInvestigation(pkg, level, {
    requestedActSlug: query.act,
    stills: filmStillsServable(),
    productionDossier: getProductionDossier(slug),
    resolveIllustrationView: illustrationView,
    resolveMeasurementMetadata:
      slug === "the-truman-show" ? trumanMeasurementMetadata : undefined,
    resolveMeasurementView:
      slug === "the-truman-show" ? describeTrumanMeasurement : undefined,
  });
  if (investigation && query.legacy !== "1")
    return (
      <FilmQuestEngine
        key={`${slug}:${level}:${investigation.activeActSlug}`}
        investigation={investigation}
        legacyHref={
          getDiveOpening(pkg)
            ? `/films/${slug}/dive?legacy=1&spoilers=minor`
            : undefined
        }
      />
    );
  const opening = getDiveOpening(pkg);
  if (!opening) notFound();
  const fear = getDiveFear(pkg, level);
  return (
    <DiveExperience
      startAtSirius={(Array.isArray(query.act) ? query.act[0] : query.act)?.trim().toLowerCase() === "sirius"}
      title={pkg.film.title}
      articleHref={withSpoilerQuery(`/films/${slug}`, level)}
      journeyHref={`/films/${slug}/dive`}
      fear={fear}
      memory={getDiveMemory(pkg, level)}
      {...opening}
    />
  );
}
