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
import { trumanDoorSession, trumanSessionStills } from "@/data/films/the-truman-show-session";
import { trumanKitchenSession, trumanKitchenSessionStills } from "@/data/films/the-truman-show-kitchen-session";
import { assertValidFilmRegistry } from "@/lib/film-package-integrity";
import type { FilmSessionDefinition } from "@/lib/film-session";
import type { ArticleSceneStill } from "@/lib/film-package";

const rawFilmPackages = [...fixtureFilmPackages, theTrumanShowCanonicalPackage, theFastAndTheFuriousDraftPackage];

assertValidFilmRegistry(rawFilmPackages, {
  resolveArticleMeasurement: (ref, slug) => slug === "the-truman-show" ? trumanMeasurementMetadata(ref) : undefined,
  // The measured digits belong to Film 001's master. Handing them to every
  // package made a second film's own numbers read as retyped prose, and made
  // Truman's numbers unverified for it at the same time.
  articleMeasuredValues: (slug) => slug === "the-truman-show" ? trumanMeasuredDigitStrings : undefined,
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

/**
 * Research sessions are instruments layered over a validated package, not a
 * second edition. They are exposed here so routes never import film data
 * directly; a slug without a session simply has no instrument yet.
 */
const sessionDefinitions: Record<string, FilmSessionDefinition[]> = {
  [trumanDoorSession.filmSlug]: [trumanDoorSession, trumanKitchenSession],
};
const sessionStills: Record<string, Record<string, ArticleSceneStill>> = {
  [trumanDoorSession.filmSlug]: { ...trumanSessionStills, ...trumanKitchenSessionStills },
};

/**
 * Sessions are addressed by id, because one film can carry more than one
 * instrument. Without an id the first (primary) session answers, so every
 * existing link keeps working and new sessions never reorder the entrance.
 */
export function getFilmSessions(slug: string): FilmSessionDefinition[] {
  return sessionDefinitions[slug] ?? [];
}

export function getFilmSessionDefinition(slug: string, sessionId?: string) {
  const sessions = getFilmSessions(slug);
  return sessionId ? sessions.find((session) => session.id === sessionId) : sessions[0];
}

export function getFilmSessionStills(slug: string) {
  return sessionStills[slug];
}

export function getFilmPackageBySlug(slug: string) {
  return filmPackages.find((filmPackage) => filmPackage.film.slug === slug);
}

export function requireFilmPackageBySlug(slug: string) {
  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage) throw new Error(`Configured film package "${slug}" is not present in the validated registry.`);
  return filmPackage;
}
