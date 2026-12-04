import type { ArticleMeasurementView } from "@/lib/film-article";
import {
  projectFilmInvestigation,
  projectFilmInvestigationEntry,
  type ProjectedFilmInvestigation,
  type ProjectedInvestigationEntry,
} from "@/lib/film-investigation";
import type { ArticleMeasurementMetadata, ArticleMeasurementRef } from "@/lib/film-package";
import type { SpoilerLevel } from "@/lib/spoilers";
import { illustrationView } from "@/data/film-illustrations";
import { filmPackages, getFilmPackageBySlug } from "@/data/film-registry";
import { getProductionDossier } from "@/data/films/production-dossiers";
import {
  describeTrumanMeasurement,
  trumanMeasurementMetadata,
} from "@/data/films/the-truman-show-master-windows";

/**
 * Per-film master measurement resolvers.
 * Adding measured timing for Film 002+ registers one entry here — routes never
 * branch on specific film slugs.
 */
type FilmMeasurementResolvers = {
  resolveMetadata: (ref: ArticleMeasurementRef) => ArticleMeasurementMetadata | undefined;
  resolveView: (ref: ArticleMeasurementRef) => ArticleMeasurementView | undefined;
};

const measurementResolversBySlug: ReadonlyMap<string, FilmMeasurementResolvers> = new Map([
  [
    "the-truman-show",
    {
      resolveMetadata: trumanMeasurementMetadata,
      resolveView: describeTrumanMeasurement,
    },
  ],
]);

export type InvestigationRouteOptions = {
  requestedActSlug?: string | string[] | null;
  /** Mirrors site film-still availability (Decision #43). Defaults to false (fail-closed). */
  stills?: boolean;
  /** Mirrors `isPreviewContentEnabled()`; defaults to false so unpublished drafts stay hidden. */
  includePreview?: boolean;
};

/**
 * Lists every film slug that currently provides a canonical `FilmInvestigation`
 * respecting the publication visibility boundary. Intended for route
 * `generateStaticParams` with zero film-specific hardcoding.
 */
export function listInvestigatableFilmSlugs(
  options: { includePreview?: boolean } = {},
): string[] {
  const includePreview = options.includePreview === true;
  return filmPackages
    .filter((pkg) => Boolean(pkg.investigation) && (includePreview || pkg.film.status === "published"))
    .map((pkg) => pkg.film.slug);
}

/**
 * Single server-side entrypoint for `/films/[slug]/dive`: resolves the package,
 * production dossier, registered editorial illustrations and any measured
 * viewing-master dataset for `slug`, then projects strictly for `spoilerLevel`.
 */
export function projectFilmInvestigationForSlug(
  slug: string,
  spoilerLevel: SpoilerLevel,
  options: InvestigationRouteOptions = {},
): ProjectedFilmInvestigation | null {
  const pkg = getFilmPackageBySlug(slug);
  if (!pkg || !pkg.investigation) return null;
  if (pkg.film.status !== "published" && options.includePreview !== true) return null;

  const measurements = measurementResolversBySlug.get(pkg.film.slug);
  return projectFilmInvestigation(pkg, spoilerLevel, {
    requestedActSlug: options.requestedActSlug,
    stills: options.stills === true,
    productionDossier: getProductionDossier(pkg.film.slug),
    resolveMeasurementMetadata: measurements?.resolveMetadata,
    resolveMeasurementView: measurements?.resolveView,
    resolveIllustrationView: illustrationView,
  });
}

/**
 * Lightweight spoiler-safe investigation summary and bidirectional
 * `sectionAnchors` map for the unified film reading route (`/films/[slug]`).
 */
export function projectFilmInvestigationEntryForSlug(
  slug: string,
  spoilerLevel: SpoilerLevel,
  options: { includePreview?: boolean } = {},
): ProjectedInvestigationEntry | null {
  const pkg = getFilmPackageBySlug(slug);
  if (!pkg || !pkg.investigation) return null;
  if (pkg.film.status !== "published" && options.includePreview !== true) return null;

  return projectFilmInvestigationEntry(pkg, spoilerLevel);
}
