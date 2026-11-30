import { filmPackages as fixtureFilmPackages } from "@/data/film-fixtures";
import { theFastAndTheFuriousDraftPackage } from "@/data/films/the-fast-and-the-furious";
import { theTrumanShowCanonicalPackage } from "@/data/films/the-truman-show-canonical";
import {
  trumanMeasurementMetadata,
  trumanMeasuredDigitStrings,
} from "@/data/films/the-truman-show-master-windows";
import { illustrationFacts } from "@/data/film-illustrations";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { productionClaimValidationMap } from "@/lib/film-investigation-integrity";
import { assertValidFilmRegistry } from "@/lib/film-package-integrity";

const rawFilmPackages = [...fixtureFilmPackages, theTrumanShowCanonicalPackage, theFastAndTheFuriousDraftPackage];

assertValidFilmRegistry(rawFilmPackages, {
  resolveArticleMeasurement: (ref, slug) => slug === "the-truman-show" ? trumanMeasurementMetadata(ref) : undefined,
  articleMeasuredValues: trumanMeasuredDigitStrings,
  resolveArticleContextSources: (slug) => {
    const dossier = getProductionDossier(slug);
    return dossier ? new Set(dossier.sources.map((source) => source.id)) : undefined;
  },
  resolveProductionClaims: (slug) => productionClaimValidationMap(getProductionDossier(slug)),
  // Pictures placed in an article must exist in the illustration registry and
  // must be original drawings: the build refuses a still.
  resolveIllustration: illustrationFacts,
});

/** Canonical validated read surface for application routes and projections. */
export const filmPackages = rawFilmPackages;

export function getFilmPackageBySlug(slug: string) {
  return filmPackages.find((filmPackage) => filmPackage.film.slug === slug);
}

export function requireFilmPackageBySlug(slug: string) {
  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage) throw new Error(`Configured film package "${slug}" is not present in the validated registry.`);
  return filmPackage;
}
