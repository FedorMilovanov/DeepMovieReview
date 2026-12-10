import type { MetadataRoute } from "next";
import { filmPackages } from "@/data/film-registry";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { resolveSiteOrigin } from "@/lib/site-publication-policy";
import { siteIndexingEnabled } from "@/lib/site-indexing";

/**
 * Evaluated per request, like the pages it describes. `robots.txt` and
 * `sitemap.xml` describe what is indexable *now*; baking them at build time
 * lets them disagree with a page that reads the same switch at request time.
 */
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const indexingEnabled = siteIndexingEnabled();

  if (!indexingEnabled) return [];

  const origin = resolveSiteOrigin();
  return [
    { url: `${origin}/` },
    { url: `${origin}/films` },
    { url: `${origin}/methodology` },
    ...filmPackages
      .filter((filmPackage) => filmPackage.film.status === "published")
      .flatMap((filmPackage) => [
        { url: `${origin}/films/${filmPackage.film.slug}` },
        ...(getProductionDossier(filmPackage.film.slug)
          ? [{ url: `${origin}/films/${filmPackage.film.slug}/making` }]
          : []),
      ]),
  ];
}
