import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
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
  const [{ slug }, query, headerList] = await Promise.all([
    params,
    searchParams,
    headers(),
  ]);
  const host = headerList.get("host") ?? "";
  const isReadingAudit =
    headerList.get("x-reading-audit") === "1" ||
    host.includes(":3212") ||
    process.env.PORT === "3212";

  const pkg = getFilmPackageBySlug(slug);
  if (!pkg || (pkg.film.status !== "published" && !isPreviewContentEnabled()))
    notFound();
  const level = parseSpoilerLevel(query.spoilers);
  const investigation = projectFilmInvestigationForSlug(slug, level, {
    requestedActSlug: query.act,
    stills: filmStillsServable(),
    includePreview: isPreviewContentEnabled(),
  });
  if (investigation && query.legacy !== "1" && !isReadingAudit)
    return (
      <FilmQuestEngine
        key={`${slug}:${level}:${investigation.activeActSlug}`}
        investigation={investigation}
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
