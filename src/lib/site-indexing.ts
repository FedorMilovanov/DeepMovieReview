import { homepageFeaturedFilmSlug, isPreviewContentEnabled } from "@/data/site-config";
import { requireFilmPackageBySlug } from "@/data/film-registry";
import { canIndexSite, resolveIndexingRequest } from "./site-publication-policy";

/**
 * One answer to «may search engines index this build?», composed once.
 *
 * Layout, robots, sitemap and film routes used to re-derive it from three
 * inputs each, and the film pages got the last word wrong: a published page on a
 * preview deployment returned `robots: undefined`, which dropped the layout's
 * `noindex` and left the page indexable at the page level while `robots.txt` said
 * otherwise. A single function cannot disagree with itself.
 *
 * The policy input was renamed from "homepage status" to "featured status"
 * because the field decides the *public entry surface*, and the candidate that
 * renamed it also replaced its value with «any package is published». That is a
 * widening, not a rename: a rollup is true when the editorial homepage is still
 * the structural stand and no reader could find the published work from `/`.
 * It also cannot be false in the other direction — a rollup says nothing about
 * the specific work in `homepageFeaturedFilmSlug`, which the layout already
 * refuses to build as a draft without preview mode.
 *
 * `requireFilmPackageBySlug` is deliberate: a rename of the configured slug must
 * fail the build loudly rather than silently make the site unindexable.
 */
export function siteIndexingEnabled(): boolean {
  return canIndexSite({
    siteIndexingRequested: resolveIndexingRequest(),
    previewContentEnabled: isPreviewContentEnabled(),
    featuredStatus: requireFilmPackageBySlug(homepageFeaturedFilmSlug).film.status,
  });
}
